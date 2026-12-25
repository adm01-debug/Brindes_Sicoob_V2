-- EDG-18: gatilhos de workflow por evento e retorno de enriquecimento de pedidos.
--
-- Duas lacunas reais nesta ficha:
--
-- 1. O unico caminho de saida de evento era `dispatch_quote_webhook_event`, que
--    dispara `http_post` sincrono no meio da transacao comercial. Se o destino
--    estiver lento, o COMMIT do pedido espera; se o dispatcher recusar, o evento
--    some no WARNING. Nao havia fila duravel para evento de negocio.
--    `enqueue_outbound_event` grava o evento em `outbound_event_queue`, um worker
--    drena para `webhook-dispatcher` (que ja tem retry, breaker e log) e a
--    propria fila reenfileira o que falhou com backoff exponencial.
--
-- 2. O `inbound-webhook-processor` entregava o evento ao dispatcher e descartava
--    a resposta: nao existia "retorno de enriquecimento". `enrich_sicoob_order`
--    aceita o payload devolvido pela automacao externa, valida contra o pedido e
--    grava o complemento em `sicoob_orders.enrichment`, registrando o que mudou
--    em `sicoob_order_enrichments` para auditoria.

-- ── 1. Fila duravel de eventos de saida ─────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.outbound_event_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  payload_hash text GENERATED ALWAYS AS (md5(payload::text)) STORED,
  status text NOT NULL DEFAULT 'pending',
  attempts integer NOT NULL DEFAULT 0,
  max_attempts integer NOT NULL DEFAULT 5,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  leased_until timestamptz,
  last_status_code integer,
  last_error text,
  origin_table text,
  origin_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz
);

COMMENT ON TABLE public.outbound_event_queue IS
  'EDG-18: fila duravel dos eventos de negocio que vao para webhook-dispatcher. Substitui o http_post sincrono dentro da transacao.';

ALTER TABLE public.outbound_event_queue DROP CONSTRAINT IF EXISTS outbound_event_queue_status_check;
ALTER TABLE public.outbound_event_queue
  ADD CONSTRAINT outbound_event_queue_status_check
  CHECK (status IN ('pending', 'sending', 'sent', 'failed', 'dead'));

ALTER TABLE public.outbound_event_queue DROP CONSTRAINT IF EXISTS outbound_event_queue_attempts_check;
ALTER TABLE public.outbound_event_queue
  ADD CONSTRAINT outbound_event_queue_attempts_check
  CHECK (attempts >= 0 AND max_attempts BETWEEN 1 AND 20);

CREATE INDEX IF NOT EXISTS idx_outbound_event_queue_pronta
  ON public.outbound_event_queue (next_attempt_at)
  WHERE status IN ('pending', 'failed');

CREATE INDEX IF NOT EXISTS idx_outbound_event_queue_origem
  ON public.outbound_event_queue (origin_table, origin_id);

-- Um evento de negocio nao pode ser enfileirado duas vezes: a mesma tabela, o
-- mesmo registro e o mesmo evento com payload identico e a mesma informacao.
CREATE UNIQUE INDEX IF NOT EXISTS uq_outbound_event_queue_dedupe
  ON public.outbound_event_queue (event, payload_hash, COALESCE(origin_table, ''), COALESCE(origin_id, '00000000-0000-0000-0000-000000000000'::uuid));

ALTER TABLE public.outbound_event_queue ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins read outbound_event_queue" ON public.outbound_event_queue;
CREATE POLICY "Admins read outbound_event_queue"
  ON public.outbound_event_queue FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));

-- Nenhum INSERT/UPDATE/DELETE por policy: a fila so e escrita por funcao
-- SECURITY DEFINER e pela edge com service_role (que ignora RLS).

-- Enfileira sem chamar HTTP. Devolve o id, ou NULL quando ja existia o mesmo
-- evento (a deduplicacao nao e erro). SECURITY DEFINER porque o trigger roda no
-- contexto do usuario comercial, que nao tem escrita direta na fila.
CREATE OR REPLACE FUNCTION public.enqueue_outbound_event(
  p_event text,
  p_payload jsonb,
  p_origin_table text DEFAULT NULL,
  p_origin_id uuid DEFAULT NULL,
  p_max_attempts integer DEFAULT 5
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_id uuid;
  v_existe boolean;
BEGIN
  IF COALESCE(btrim(p_event), '') = '' THEN
    RETURN NULL;
  END IF;

  -- Sem assinante ativo nao ha para quem entregar: nao polui a fila.
  IF NOT EXISTS (
    SELECT 1
    FROM public.outbound_webhooks w
    WHERE w.active = true AND p_event = ANY (w.events)
  ) AND NOT EXISTS (
    SELECT 1
    FROM public.webhook_configs c
    WHERE c.is_active = true AND p_event = ANY (c.events)
  ) THEN
    RETURN NULL;
  END IF;

  SELECT true, q.id INTO v_existe, v_id
  FROM public.outbound_event_queue q
  WHERE q.event = p_event
    AND q.payload_hash = md5(COALESCE(p_payload, '{}'::jsonb)::text)
    AND COALESCE(q.origin_table, '') = COALESCE(p_origin_table, '')
    AND COALESCE(q.origin_id, '00000000-0000-0000-0000-000000000000'::uuid)
        = COALESCE(p_origin_id, '00000000-0000-0000-0000-000000000000'::uuid)
  LIMIT 1;

  IF v_existe THEN
    RETURN v_id;
  END IF;

  INSERT INTO public.outbound_event_queue (
    event, payload, origin_table, origin_id, max_attempts
  ) VALUES (
    p_event, COALESCE(p_payload, '{}'::jsonb), p_origin_table, p_origin_id,
    GREATEST(1, LEAST(COALESCE(p_max_attempts, 5), 20))
  )
  RETURNING id INTO v_id;

  RETURN v_id;
EXCEPTION WHEN unique_violation THEN
  -- Corrida entre duas transacoes com o mesmo evento: a outra ja enfileirou.
  RETURN NULL;
END;
$function$;

REVOKE ALL ON FUNCTION public.enqueue_outbound_event(text, jsonb, text, uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.enqueue_outbound_event(text, jsonb, text, uuid, integer) TO authenticated, service_role;

-- Reivindica um lote pronto com lease (mesmo padrao do EDG-17): worker que morre
-- no meio devolve o evento para a fila quando o lease expira.
CREATE OR REPLACE FUNCTION public.claim_outbound_events(
  p_limit integer DEFAULT 50,
  p_lease_seconds integer DEFAULT 120
)
RETURNS TABLE (
  id uuid,
  event text,
  payload jsonb,
  attempts integer,
  max_attempts integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
BEGIN
  RETURN QUERY
  WITH alvo AS (
    SELECT q.id
    FROM public.outbound_event_queue q
    WHERE q.status IN ('pending', 'failed')
      AND q.attempts < q.max_attempts
      AND q.next_attempt_at <= now()
      AND (q.leased_until IS NULL OR q.leased_until < now())
    ORDER BY q.next_attempt_at
    LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 50), 200))
    FOR UPDATE SKIP LOCKED
  ), claimed AS (
    UPDATE public.outbound_event_queue q
       SET status = 'sending',
           leased_until = now() + make_interval(secs => GREATEST(30, COALESCE(p_lease_seconds, 120))),
           attempts = q.attempts + 1
      FROM alvo
     WHERE q.id = alvo.id
    RETURNING q.id, q.event, q.payload, q.attempts, q.max_attempts
  )
  SELECT c.id, c.event, c.payload, c.attempts, c.max_attempts FROM claimed c;
END;
$function$;

REVOKE ALL ON FUNCTION public.claim_outbound_events(integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_outbound_events(integer, integer) TO service_role;

-- Fecha o evento reivindicado. `sent` encerra; `failed` volta com backoff
-- exponencial; ao atingir `max_attempts` vira `dead` (diagnostico preservado em
-- `last_error`) em vez de girar para sempre.
CREATE OR REPLACE FUNCTION public.finish_outbound_event(
  p_event_id uuid,
  p_ok boolean,
  p_status_code integer DEFAULT NULL,
  p_error text DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_row public.outbound_event_queue;
  v_status text;
  v_backoff interval;
BEGIN
  SELECT * INTO v_row
  FROM public.outbound_event_queue
  WHERE id = p_event_id;

  IF NOT FOUND THEN
    RETURN 'nao_encontrado';
  END IF;

  IF p_ok THEN
    UPDATE public.outbound_event_queue
       SET status = 'sent',
           processed_at = now(),
           leased_until = NULL,
           last_status_code = p_status_code,
           last_error = NULLIF(btrim(COALESCE(p_error, '')), '')
     WHERE id = p_event_id;
    RETURN 'sent';
  END IF;

  IF v_row.attempts >= v_row.max_attempts THEN
    v_status := 'dead';
  ELSE
    v_status := 'failed';
    -- 30s, 60s, 120s, 240s … limitado a 1 hora.
    v_backoff := make_interval(secs => LEAST(3600, 30 * (2 ^ GREATEST(0, v_row.attempts - 1)))::int);
  END IF;

  UPDATE public.outbound_event_queue
     SET status = v_status,
         leased_until = NULL,
         last_status_code = p_status_code,
         last_error = NULLIF(btrim(COALESCE(p_error, '')), ''),
         next_attempt_at = COALESCE(now() + v_backoff, next_attempt_at),
         processed_at = CASE WHEN v_status = 'dead' THEN now() ELSE NULL END
   WHERE id = p_event_id;

  RETURN v_status;
END;
$function$;

REVOKE ALL ON FUNCTION public.finish_outbound_event(uuid, boolean, integer, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finish_outbound_event(uuid, boolean, integer, text) TO service_role;

-- ── 2. Retorno de enriquecimento de pedido ─────────────────────────────────
--
-- O complemento nao altera valor, quantidade nem status: isso e regra de
-- negocio comercial e tem fluxo proprio. Aqui entram os dados que a automacao
-- externa descobre (prazo confirmado, codigo do fornecedor, observacao de
-- producao, rastreio previsto), guardados como jsonb com procedencia.

ALTER TABLE public.sicoob_orders
  ADD COLUMN IF NOT EXISTS enrichment jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS enriched_at timestamptz;

COMMENT ON COLUMN public.sicoob_orders.enrichment IS
  'EDG-18: complemento do pedido devolvido por automacao externa. Nunca substitui total_amount, status nem itens.';
COMMENT ON COLUMN public.sicoob_orders.enriched_at IS
  'EDG-18: ultima vez que o enriquecimento foi aceito por enrich_sicoob_order.';

CREATE TABLE IF NOT EXISTS public.sicoob_order_enrichments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.sicoob_orders(id) ON DELETE CASCADE,
  source text NOT NULL,
  origem_externa text,
  payload jsonb NOT NULL,
  campos_alterados text[] NOT NULL DEFAULT ARRAY[]::text[],
  received_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.sicoob_order_enrichments IS
  'EDG-18: historico de cada retorno de enriquecimento aceito (quem mandou, o que chegou, o que mudou).';

CREATE INDEX IF NOT EXISTS idx_sicoob_order_enrichments_order
  ON public.sicoob_order_enrichments (order_id, received_at DESC);

ALTER TABLE public.sicoob_order_enrichments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sicoob_order_enrichments_leitura" ON public.sicoob_order_enrichments;
CREATE POLICY "sicoob_order_enrichments_leitura"
  ON public.sicoob_order_enrichments FOR SELECT
  USING (public.sicoob_current_actor_can_read_order(order_id));

-- Aplica o retorno. Idempotente por natureza: o mesmo payload duas vezes grava
-- duas linhas de historico mas o complemento fica igual.
CREATE OR REPLACE FUNCTION public.enrich_sicoob_order(
  p_order_id uuid,
  p_source text,
  p_enrichment jsonb,
  p_origem_externa text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_atual jsonb;
  v_novo jsonb;
  v_alterados text[];
  v_chaves text[];
  v_k text;
  v_antes text;
  v_depois text;
BEGIN
  IF p_order_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'order_id_obrigatorio');
  END IF;

  IF p_enrichment IS NULL OR jsonb_typeof(p_enrichment) <> 'object' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'enrichment_precisa_ser_objeto');
  END IF;

  IF COALESCE(btrim(p_source), '') = '' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'source_obrigatorio');
  END IF;

  -- Campos que a automacao nao pode tocar: sao regra comercial.
  IF p_enrichment ? 'total_amount' OR p_enrichment ? 'status' OR p_enrichment ? 'id' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'campo_protegido');
  END IF;

  SELECT COALESCE(enrichment, '{}'::jsonb) INTO v_atual
  FROM public.sicoob_orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'pedido_inexistente');
  END IF;

  v_novo := v_atual || p_enrichment;

  v_chaves := ARRAY(SELECT jsonb_object_keys(p_enrichment));
  v_alterados := ARRAY[]::text[];

  FOREACH v_k IN ARRAY v_chaves LOOP
    v_antes := v_atual ->> v_k;
    v_depois := v_novo ->> v_k;
    IF v_antes IS DISTINCT FROM v_depois THEN
      v_alterados := v_alterados || v_k;
    END IF;
  END LOOP;

  UPDATE public.sicoob_orders
     SET enrichment = v_novo,
         enriched_at = now(),
         updated_at = now()
   WHERE id = p_order_id;

  INSERT INTO public.sicoob_order_enrichments (
    order_id, source, origem_externa, payload, campos_alterados
  ) VALUES (
    p_order_id, left(btrim(p_source), 120), NULLIF(btrim(COALESCE(p_origem_externa, '')), ''),
    p_enrichment, v_alterados
  );

  RETURN jsonb_build_object(
    'ok', true,
    'order_id', p_order_id,
    'campos_alterados', to_jsonb(v_alterados),
    'enrichment', v_novo
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.enrich_sicoob_order(uuid, text, jsonb, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enrich_sicoob_order(uuid, text, jsonb, text) TO service_role;

-- ── 3. Assinatura de pedido na saída ───────────────────────────────────────
--
-- O trigger antigo so sabia publicar quote.*, order.* (tabela `orders`, do
-- e-commerce) e kit. O pedido Sicoob, que e o que a automacao precisa enriquecer,
-- nao publicava nada. Este trigger novo usa a fila duravel.

CREATE OR REPLACE FUNCTION public.enqueue_sicoob_order_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_event text;
  v_payload jsonb;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_event := 'sicoob_order.created';
  ELSIF OLD.status IS DISTINCT FROM NEW.status THEN
    v_event := 'sicoob_order.status_changed';
  ELSIF OLD.total_amount IS DISTINCT FROM NEW.total_amount THEN
    v_event := 'sicoob_order.amount_changed';
  ELSE
    RETURN NEW;
  END IF;

  v_payload := jsonb_build_object(
    'id', NEW.id,
    'status', NEW.status,
    'total_amount', NEW.total_amount,
    'cooperative_id', NEW.cooperative_id,
    'pa_id', NEW.pa_id,
    'previous_status', CASE WHEN TG_OP = 'UPDATE' THEN OLD.status ELSE NULL END,
    'updated_at', NEW.updated_at
  );

  PERFORM public.enqueue_outbound_event(
    v_event, v_payload, TG_TABLE_NAME, NEW.id, 5
  );

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Falha de integracao nao desfaz a operacao comercial (mesmo criterio do
  -- trigger de orcamento).
  RAISE WARNING 'Falha ao enfileirar evento de pedido Sicoob (SQLSTATE %)', SQLSTATE;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_sicoob_orders_evento_saida ON public.sicoob_orders;

CREATE TRIGGER trg_sicoob_orders_evento_saida
  AFTER INSERT OR UPDATE OF status, total_amount ON public.sicoob_orders
  FOR EACH ROW
  EXECUTE FUNCTION public.enqueue_sicoob_order_event();

-- ── 4. Worker: drena a fila para o webhook-dispatcher ──────────────────────

CREATE OR REPLACE FUNCTION public.dispatch_outbound_event_worker()
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_job_id bigint;
  v_project_url text;
  v_segredo text;
BEGIN
  SELECT decrypted_secret INTO v_project_url
  FROM vault.decrypted_secrets
  WHERE name = 'sicoob_project_url'
  ORDER BY updated_at DESC
  LIMIT 1;

  SELECT decrypted_secret INTO v_segredo
  FROM vault.decrypted_secrets
  WHERE name = 'webhook_dispatcher_secret'
  ORDER BY updated_at DESC
  LIMIT 1;

  v_project_url := rtrim(COALESCE(v_project_url, ''), '/');

  IF v_project_url !~ '^https://[a-z0-9-]+[.]supabase[.]co$'
     OR length(COALESCE(v_segredo, '')) NOT BETWEEN 32 AND 512 THEN
    RAISE WARNING 'Fila de eventos sem destino configurado no Vault';
    RETURN NULL;
  END IF;

  SELECT net.http_post(
    url := v_project_url || '/functions/v1/outbound-event-worker',
    body := jsonb_build_object('limit', 50),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-internal-secret', v_segredo
    ),
    timeout_milliseconds := 10000
  ) INTO v_job_id;

  RETURN v_job_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.dispatch_outbound_event_worker() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dispatch_outbound_event_worker() TO postgres, service_role;

DO $$
BEGIN
  PERFORM cron.unschedule('outbound-event-worker')
  WHERE EXISTS (
    SELECT 1 FROM cron.job WHERE jobname = 'outbound-event-worker'
  );
EXCEPTION WHEN OTHERS THEN
  NULL;
END;
$$;

SELECT cron.schedule(
  'outbound-event-worker',
  '* * * * *',
  $$SELECT public.dispatch_outbound_event_worker()$$
);
