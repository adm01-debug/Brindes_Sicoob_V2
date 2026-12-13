-- EDG-17: o webhook de entrada aceitava o evento (assinatura + allowlist) e parava
-- ali — `processed = true` significava "aceito", não "tratado". O dado ficava parado
-- em `inbound_webhook_events`, sem destino. Este arquivo entrega o lado servidor do
-- roteador: estado de processamento na própria fila, claim/finish com lease (mesmo
-- padrão de `retry_failed_webhook_deliveries`), credencial de cron no Vault e o cron
-- que chama a Edge `inbound-webhook-processor`.

ALTER TABLE public.inbound_webhook_events
  ADD COLUMN IF NOT EXISTS handler text,
  ADD COLUMN IF NOT EXISTS handler_status text,
  ADD COLUMN IF NOT EXISTS handler_attempts integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS handler_next_attempt_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS handler_leased_until timestamptz,
  ADD COLUMN IF NOT EXISTS handler_error text,
  ADD COLUMN IF NOT EXISTS handler_processed_at timestamptz;

ALTER TABLE public.inbound_webhook_events
  DROP CONSTRAINT IF EXISTS inbound_webhook_events_handler_status_check;

ALTER TABLE public.inbound_webhook_events
  ADD CONSTRAINT inbound_webhook_events_handler_status_check
  CHECK (handler_status IS NULL OR handler_status IN ('pending', 'handled', 'skipped', 'failed'));

ALTER TABLE public.inbound_webhook_events
  DROP CONSTRAINT IF EXISTS inbound_webhook_events_handler_attempts_check;

ALTER TABLE public.inbound_webhook_events
  ADD CONSTRAINT inbound_webhook_events_handler_attempts_check
  CHECK (handler_attempts >= 0);

-- Histórico não é reenviado: eventos anteriores ao roteador ficam como ignorados,
-- com o motivo registrado. Reencaminhar meses de log produziria efeito externo falso.
UPDATE public.inbound_webhook_events
   SET handler_status = 'skipped',
       handler_error = 'evento_anterior_ao_roteador',
       handler_processed_at = now()
 WHERE handler_status IS NULL;

-- Quem grava o evento é o handler `webhook-inbound`: ele não precisa saber da
-- fila nova. O status inicial sai do próprio `processed` (aceito = entra na
-- fila, recusado = ignorado com o motivo já gravado em `error`), então o deploy
-- da Edge não depende de ordem em relação a esta migration.
CREATE OR REPLACE FUNCTION public.inbound_webhook_events_status_do_handler()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $function$
BEGIN
  IF NEW.handler_status IS NULL THEN
    IF NEW.processed THEN
      NEW.handler_status := 'pending';
    ELSE
      NEW.handler_status := 'skipped';
      NEW.handler_processed_at := COALESCE(NEW.handler_processed_at, now());
      NEW.handler_error := COALESCE(NEW.handler_error, NULLIF(NEW.error, ''), 'evento_recusado');
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_inbound_webhook_events_handler_status ON public.inbound_webhook_events;

CREATE TRIGGER trg_inbound_webhook_events_handler_status
  BEFORE INSERT OR UPDATE OF processed, handler_status ON public.inbound_webhook_events
  FOR EACH ROW
  EXECUTE FUNCTION public.inbound_webhook_events_status_do_handler();

CREATE INDEX IF NOT EXISTS idx_inbound_webhook_events_handler_queue
  ON public.inbound_webhook_events (handler_next_attempt_at)
  WHERE handler_status IN ('pending', 'failed');

-- Reivindica até `p_limit` eventos prontos, com lease: se o worker morrer no meio,
-- o evento volta para a fila quando o lease expira. `p_max_attempts` corta o loop
-- infinito de payload que o destino sempre rejeita.
CREATE OR REPLACE FUNCTION public.claim_inbound_webhook_events(
  p_limit integer DEFAULT 20,
  p_lease_seconds integer DEFAULT 120,
  p_max_attempts integer DEFAULT 5
)
RETURNS TABLE (
  id uuid,
  endpoint_id uuid,
  event_type text,
  payload jsonb,
  source_system text,
  handler_attempts integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
BEGIN
  RETURN QUERY
  WITH alvo AS (
    SELECT e.id
    FROM public.inbound_webhook_events e
    WHERE e.handler_status IN ('pending', 'failed')
      AND e.handler_attempts < GREATEST(1, COALESCE(p_max_attempts, 5))
      AND e.handler_next_attempt_at <= now()
      AND (e.handler_leased_until IS NULL OR e.handler_leased_until < now())
    ORDER BY e.handler_next_attempt_at
    LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 20), 100))
    FOR UPDATE SKIP LOCKED
  ), claimed AS (
    UPDATE public.inbound_webhook_events e
       SET handler_leased_until = now() + make_interval(secs => GREATEST(30, COALESCE(p_lease_seconds, 120))),
           handler_attempts = e.handler_attempts + 1,
           handler_status = 'pending'
      FROM alvo
     WHERE e.id = alvo.id
    RETURNING e.id, e.endpoint_id, e.event_type, e.payload, e.handler_attempts
  )
  SELECT c.id, c.endpoint_id, c.event_type, c.payload, ep.source_system, c.handler_attempts
  FROM claimed c
  LEFT JOIN public.inbound_webhook_endpoints ep ON ep.id = c.endpoint_id;
END;
$function$;

-- Fecha o evento. `failed` volta para a fila com backoff exponencial (60s, 120s,
-- 240s, 480s, 960s) até o teto de tentativas; `handled`/`skipped` são terminais.
CREATE OR REPLACE FUNCTION public.finish_inbound_webhook_event(
  p_event_id uuid,
  p_outcome text,
  p_handler text DEFAULT NULL,
  p_error text DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_status text;
BEGIN
  IF p_outcome NOT IN ('handled', 'skipped', 'failed') THEN
    RAISE EXCEPTION 'Resultado inválido para evento de entrada: %', p_outcome
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.inbound_webhook_events e
     SET handler_status = p_outcome,
         handler = COALESCE(p_handler, e.handler),
         handler_error = CASE WHEN p_outcome = 'failed'
                              THEN COALESCE(NULLIF(p_error, ''), 'falha_desconhecida')
                              ELSE NULL END,
         handler_processed_at = CASE WHEN p_outcome = 'failed' THEN NULL ELSE now() END,
         handler_leased_until = NULL,
         handler_next_attempt_at = CASE WHEN p_outcome = 'failed'
                                        THEN now() + make_interval(secs => LEAST(3600, (60 * power(2, GREATEST(0, e.handler_attempts - 1)))::int))
                                        ELSE now() END
   WHERE e.id = p_event_id
     AND e.handler_status = 'pending'
  RETURNING e.handler_status INTO v_status;

  RETURN v_status;
END;
$function$;

REVOKE ALL ON FUNCTION public.claim_inbound_webhook_events(integer, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_inbound_webhook_events(integer, integer, integer) TO service_role;

REVOKE ALL ON FUNCTION public.finish_inbound_webhook_event(uuid, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finish_inbound_webhook_event(uuid, text, text, text) TO service_role;

-- O cron usa o segredo interno já provisionado (`sicoob_internal_function_secret`,
-- mesmo valor do secret de Edge `INTERNAL_FUNCTION_SECRET` / dispatcher). Não é
-- criado valor novo: quem aplica a migration não tem como gravar o mesmo valor na
-- Edge, e duas fontes do mesmo segredo divergiriam em silêncio.

CREATE OR REPLACE FUNCTION public.dispatch_inbound_webhook_processor()
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, vault, net
AS $function$
DECLARE
  v_project_url text;
  v_processor_secret text;
  v_request_id bigint;
BEGIN
  SELECT decrypted_secret INTO v_project_url
  FROM vault.decrypted_secrets
  WHERE name = 'sicoob_project_url'
  ORDER BY updated_at DESC
  LIMIT 1;

  SELECT decrypted_secret INTO v_processor_secret
  FROM vault.decrypted_secrets
  WHERE name = 'sicoob_internal_function_secret'
  ORDER BY updated_at DESC
  LIMIT 1;

  v_project_url := rtrim(COALESCE(v_project_url, ''), '/');
  IF v_project_url !~ '^https://[a-z0-9-]+[.]supabase[.]co$'
     OR length(COALESCE(v_processor_secret, '')) NOT BETWEEN 32 AND 512 THEN
    RAISE WARNING 'Processador de webhooks de entrada sem sicoob_project_url/sicoob_internal_function_secret no Vault';
    RETURN NULL;
  END IF;

  SELECT net.http_post(
    url := v_project_url || '/functions/v1/inbound-webhook-processor',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_processor_secret,
      'x-sicoob-internal-secret', v_processor_secret
    ),
    body := '{"action":"process","origem":"cron-edg17"}'::jsonb,
    timeout_milliseconds := 40000
  ) INTO v_request_id;

  RETURN v_request_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.dispatch_inbound_webhook_processor() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dispatch_inbound_webhook_processor() TO service_role;

DO $block$
BEGIN
  PERFORM cron.unschedule(jobid)
  FROM cron.job
  WHERE jobname = 'inbound-webhook-processor';
END;
$block$;

SELECT cron.schedule(
  'inbound-webhook-processor',
  '*/2 * * * *',
  $cron$SELECT public.dispatch_inbound_webhook_processor();$cron$
);
