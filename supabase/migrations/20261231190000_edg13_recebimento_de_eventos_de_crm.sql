-- EDG-13: recebimento de eventos de CRM (leads e negocios) no sistema proprio.
--
-- A ficha original pedia "endpoint especifico do Bitrix, mapeamento lead/deal ->
-- tabelas do portal". O objetivo do projeto substitui o Bitrix pelos nossos
-- sistemas, entao o endpoint especifico nao deve ser criado: o `webhook-inbound`
-- ja aceita qualquer fonte configurada em `inbound_webhook_endpoints`, com HMAC
-- e allowlist. O que faltava de verdade era o MAPEAMENTO — receber o evento do
-- CRM e ele virar linha em `crm_deals`, em vez de ficar parado em
-- `inbound_webhook_events` como log.
--
-- Regras:
--   * um evento sem `external_id` nao entra: sem chave estavel nao da para
--     atualizar o mesmo negocio duas vezes sem criar duplicata;
--   * `value`, `stage` e o vinculo com orcamento nao mudam por webhook de fora
--     — sao regra comercial do portal. O evento atualiza titulo, empresa,
--     comentario, data prevista e a trilha;
--   * a origem fica gravada (`source_system`) para auditoria.

ALTER TABLE public.crm_deals
  ADD COLUMN IF NOT EXISTS external_id text,
  ADD COLUMN IF NOT EXISTS source_system text,
  ADD COLUMN IF NOT EXISTS last_event_at timestamptz;

ALTER TABLE public.crm_deals
  DROP CONSTRAINT IF EXISTS crm_deals_external_id_check;

ALTER TABLE public.crm_deals
  ADD CONSTRAINT crm_deals_external_id_check
  CHECK (external_id IS NULL OR length(btrim(external_id)) BETWEEN 1 AND 160);

-- O mesmo negocio externo nao pode existir duas vezes pela mesma origem.
CREATE UNIQUE INDEX IF NOT EXISTS uq_crm_deals_origem_externa
  ON public.crm_deals (COALESCE(source_system, ''), external_id)
  WHERE external_id IS NOT NULL;

COMMENT ON COLUMN public.crm_deals.external_id IS
  'EDG-13: identificador do negocio na origem externa (CRM/lead). Junto com source_system identifica o negocio sem duplicar.';

CREATE TABLE IF NOT EXISTS public.crm_deal_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  deal_id uuid NOT NULL REFERENCES public.crm_deals(id) ON DELETE CASCADE,
  inbound_event_id uuid REFERENCES public.inbound_webhook_events(id) ON DELETE SET NULL,
  source_system text NOT NULL,
  event_type text,
  acao text NOT NULL,
  campos_alterados text[] NOT NULL DEFAULT ARRAY[]::text[],
  payload jsonb,
  received_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.crm_deal_events IS
  'EDG-13: trilha de cada evento externo aplicado num negocio (criou, atualizou, ignorou e por que).';

CREATE INDEX IF NOT EXISTS idx_crm_deal_events_deal
  ON public.crm_deal_events (deal_id, received_at DESC);

ALTER TABLE public.crm_deal_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "crm_deal_events_leitura" ON public.crm_deal_events;
CREATE POLICY "crm_deal_events_leitura"
  ON public.crm_deal_events FOR SELECT
  USING (
    public.has_role(auth.uid(), 'admin')
    OR public.can_manage_connections(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.crm_deals d
      WHERE d.id = crm_deal_events.deal_id
        AND d.seller_user_id = auth.uid()
    )
  );

-- Mapeia os nomes que CRMs costumam usar para os mesmos campos. A ordem importa:
-- a primeira chave presente vence.
CREATE OR REPLACE FUNCTION public.crm_valor_do_evento(
  p_payload jsonb,
  p_chaves text[]
)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = pg_catalog, public
AS $function$
  SELECT NULLIF(btrim(v.valor), '')
  FROM (
    SELECT p_payload ->> k AS valor, idx
    FROM unnest(p_chaves) WITH ORDINALITY AS t(k, idx)
    WHERE jsonb_typeof(p_payload -> k) = 'string'
  ) AS v
  ORDER BY v.idx
  LIMIT 1;
$function$;

CREATE OR REPLACE FUNCTION public.apply_crm_deal_event(
  p_source_system text,
  p_event_type text,
  p_payload jsonb,
  p_inbound_event_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_origem text := left(btrim(COALESCE(p_source_system, '')), 120);
  v_external_id text;
  v_titulo text;
  v_empresa text;
  v_comentario text;
  v_data text;
  v_deal public.crm_deals%ROWTYPE;
  v_deal_id uuid;
  v_criou boolean := false;
  v_alterados text[] := ARRAY[]::text[];
  v_acao text;
BEGIN
  IF v_origem = '' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'source_system_obrigatorio');
  END IF;

  IF p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'payload_precisa_ser_objeto');
  END IF;

  v_external_id := public.crm_valor_do_evento(
    p_payload, ARRAY['external_id', 'id', 'deal_id', 'lead_id', 'codigo']
  );
  IF v_external_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'external_id_obrigatorio');
  END IF;

  SELECT * INTO v_deal
  FROM public.crm_deals d
  WHERE d.source_system = v_origem AND d.external_id = v_external_id
  FOR UPDATE;

  v_titulo := public.crm_valor_do_evento(p_payload, ARRAY['title', 'titulo', 'nome', 'name']);
  v_empresa := public.crm_valor_do_evento(p_payload, ARRAY['company_name', 'empresa', 'company']);
  v_comentario := public.crm_valor_do_evento(p_payload, ARRAY['comments', 'comentario', 'observacao', 'notes']);
  v_data := public.crm_valor_do_evento(p_payload, ARRAY['close_date', 'data_prevista', 'expected_close']);

  IF NOT FOUND THEN
    IF v_titulo IS NULL THEN
      RETURN jsonb_build_object('ok', false, 'error', 'titulo_obrigatorio_para_criar');
    END IF;

    INSERT INTO public.crm_deals (
      title, company_name, comments, close_date,
      external_id, source_system, last_event_at, created_by
    ) VALUES (
      left(v_titulo, 200),
      left(v_empresa, 200),
      left(v_comentario, 4000),
      CASE WHEN v_data ~ '^\d{4}-\d{2}-\d{2}$' THEN v_data::date ELSE NULL END,
      v_external_id,
      v_origem,
      now(),
      NULL
    )
    RETURNING id INTO v_deal_id;

    v_criou := true;
    v_acao := 'criou';
    v_alterados := ARRAY['title', 'company_name', 'comments', 'close_date'];
  ELSE
    v_deal_id := v_deal.id;
    v_acao := 'atualizou';

    UPDATE public.crm_deals d
       SET title = COALESCE(left(v_titulo, 200), d.title),
           company_name = COALESCE(left(v_empresa, 200), d.company_name),
           comments = COALESCE(left(v_comentario, 4000), d.comments),
           close_date = COALESCE(
             CASE WHEN v_data ~ '^\d{4}-\d{2}-\d{2}$' THEN v_data::date ELSE NULL END,
             d.close_date
           ),
           last_event_at = now(),
           updated_at = now()
     WHERE d.id = v_deal_id;

    IF v_titulo IS NOT NULL AND v_titulo IS DISTINCT FROM v_deal.title THEN
      v_alterados := v_alterados || ARRAY['title'];
    END IF;
    IF v_empresa IS NOT NULL AND v_empresa IS DISTINCT FROM v_deal.company_name THEN
      v_alterados := v_alterados || ARRAY['company_name'];
    END IF;
    IF v_comentario IS NOT NULL AND v_comentario IS DISTINCT FROM v_deal.comments THEN
      v_alterados := v_alterados || ARRAY['comments'];
    END IF;

    IF cardinality(v_alterados) = 0 THEN
      v_acao := 'sem_mudanca';
    END IF;
  END IF;

  INSERT INTO public.crm_deal_events (
    deal_id, inbound_event_id, source_system, event_type, acao, campos_alterados, payload
  ) VALUES (
    v_deal_id, p_inbound_event_id, v_origem, NULLIF(btrim(COALESCE(p_event_type, '')), ''),
    v_acao, v_alterados, p_payload
  );

  RETURN jsonb_build_object(
    'ok', true,
    'deal_id', v_deal_id,
    'criou', v_criou,
    'acao', v_acao,
    'campos_alterados', to_jsonb(v_alterados)
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.crm_valor_do_evento(jsonb, text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.crm_valor_do_evento(jsonb, text[]) TO service_role;

REVOKE ALL ON FUNCTION public.apply_crm_deal_event(text, text, jsonb, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_crm_deal_event(text, text, jsonb, uuid) TO service_role;
