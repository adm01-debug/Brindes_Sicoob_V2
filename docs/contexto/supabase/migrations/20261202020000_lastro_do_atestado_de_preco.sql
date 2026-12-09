-- SIC-053: o atestado de preço passa a guardar CONTRA QUAL preço ele atestou.
--
-- Estado medido no projeto oficial `cfmzkthhgliqelozlmwu` em 02/12/2026:
-- `private.quote_price_attestations` tem 9 colunas — id, actor_id, quote_id,
-- expected_row_version, payload_hash, expires_at, consumed_at,
-- consumed_transaction_id, created_at — e **nenhuma de valor**.
--
-- O vínculo criptográfico já é forte: `payload_hash` é
-- `sha256(quote - 'price_attestation_id' || 0x1f || items || 0x1f || history)`
-- e `consume_quote_price_attestation` só consome recalculando o mesmo hash a
-- partir do payload do salvamento. Ou seja, o atestado não pode ser usado para
-- outro preço.
--
-- O que falta é lastro de **auditoria**: com a linha do atestado na mão, e sem
-- o payload original, não se responde "qual era o total atestado?". Hash não é
-- reversível. Auditoria de preço fica sem número.
--
-- Esta migration só ACRESCENTA: cinco colunas anuláveis e o preenchimento delas
-- no emissor. O hash, a expiração, o consumo e a assinatura da função continuam
-- idênticos, então nenhum chamador muda e nenhuma linha antiga fica inválida.
--
-- Os nomes das chaves vêm do payload real que o front monta em
-- `src/hooks/quotes/quoteHelpers.ts` (`buildInsertPayload`/`buildUpdatePayload`):
-- subtotal, discount_amount, total, total_cost.

ALTER TABLE private.quote_price_attestations
  ADD COLUMN IF NOT EXISTS attested_total numeric(14,2),
  ADD COLUMN IF NOT EXISTS attested_subtotal numeric(14,2),
  ADD COLUMN IF NOT EXISTS attested_discount_amount numeric(14,2),
  ADD COLUMN IF NOT EXISTS attested_total_cost numeric(14,2),
  ADD COLUMN IF NOT EXISTS attested_item_count integer;

COMMENT ON COLUMN private.quote_price_attestations.attested_total IS
  'SIC-053: total do orçamento no momento do atestado. Lastro de auditoria; a autoridade continua sendo payload_hash.';

-- Converter só o que é número de verdade. Um valor fora de formato devolve NULL
-- em vez de abortar: emitir atestado nunca pode falhar por causa do lastro.
CREATE OR REPLACE FUNCTION private.quote_money_or_null(p_value text)
RETURNS numeric
LANGUAGE sql
IMMUTABLE
SET search_path TO 'pg_catalog'
AS $fn$
  SELECT CASE
    WHEN p_value ~ '^\s*-?[0-9]+(\.[0-9]+)?\s*$'
      THEN round(trim(p_value)::numeric, 2)
  END
$fn$;

REVOKE ALL ON FUNCTION private.quote_money_or_null(text) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.register_quote_price_attestation(
  p_actor_id uuid,
  p_quote_id uuid,
  p_expected_row_version integer,
  p_quote jsonb,
  p_items jsonb,
  p_history jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
DECLARE
  v_id uuid;
BEGIN
  IF COALESCE(auth.role(), '') IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Somente o serviço de preços pode emitir atestados.';
  END IF;
  IF p_actor_id IS NULL
     OR jsonb_typeof(p_quote) IS DISTINCT FROM 'object'
     OR jsonb_typeof(COALESCE(p_items, '[]'::jsonb)) IS DISTINCT FROM 'array'
     OR jsonb_typeof(COALESCE(p_history, '[]'::jsonb)) IS DISTINCT FROM 'array'
     OR (p_quote_id IS NULL AND p_expected_row_version IS NOT NULL)
     OR (p_quote_id IS NOT NULL AND COALESCE(p_expected_row_version, 0) <= 0) THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'O contexto do atestado de preço é inválido.';
  END IF;

  DELETE FROM private.quote_price_attestations
   WHERE expires_at < clock_timestamp() - interval '1 day';

  INSERT INTO private.quote_price_attestations (
    actor_id, quote_id, expected_row_version, payload_hash, expires_at,
    attested_total, attested_subtotal, attested_discount_amount,
    attested_total_cost, attested_item_count
  ) VALUES (
    p_actor_id,
    p_quote_id,
    p_expected_row_version,
    private.quote_price_payload_hash(p_quote, p_items, p_history),
    clock_timestamp() + interval '5 minutes',
    private.quote_money_or_null(p_quote ->> 'total'),
    private.quote_money_or_null(p_quote ->> 'subtotal'),
    private.quote_money_or_null(p_quote ->> 'discount_amount'),
    private.quote_money_or_null(p_quote ->> 'total_cost'),
    jsonb_array_length(COALESCE(p_items, '[]'::jsonb))
  )
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$function$;

-- Assercao: roda na mesma transacao, entao qualquer desvio aborta a aplicacao.
DO $sic053_assert$
DECLARE
  v_colunas integer;
  v_preenche integer;
BEGIN
  SELECT count(*) INTO v_colunas
    FROM information_schema.columns
   WHERE table_schema = 'private'
     AND table_name = 'quote_price_attestations'
     AND column_name IN ('attested_total', 'attested_subtotal',
                         'attested_discount_amount', 'attested_total_cost',
                         'attested_item_count');
  IF v_colunas <> 5 THEN
    RAISE EXCEPTION 'esperava 5 colunas de lastro, encontrei %', v_colunas;
  END IF;

  SELECT count(*) INTO v_preenche
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.proname = 'register_quote_price_attestation'
     AND pg_get_functiondef(p.oid) LIKE '%quote_money_or_null%';
  IF v_preenche <> 1 THEN
    RAISE EXCEPTION 'o emissor do atestado nao esta preenchendo o lastro';
  END IF;

  -- O contrato que NAO pode mudar: o hash segue sendo a autoridade e o
  -- consumidor segue exigindo a pilha do salvamento atestado.
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = 'consume_quote_price_attestation'
       AND pg_get_functiondef(p.oid) LIKE '%quote_price_payload_hash%'
  ) THEN
    RAISE EXCEPTION 'o consumidor do atestado perdeu a checagem de hash';
  END IF;
END
$sic053_assert$;
