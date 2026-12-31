-- E650: as regras de validade do orcamento comparavam `valid_until::date` com
-- CURRENT_DATE em UTC (o banco roda em UTC). Das 21h a meia-noite de Brasilia,
-- UTC ja e o dia seguinte: o link publico parava de aceitar a aprovacao as 21h e
-- o orcamento vencia um dia antes. Passa a comparar com o dia de Brasilia.
--
-- Aplica tambem o SIC-056 (20261222203000), que esta na main desde a #1182 mas
-- nao constava do registro de producao: sem ele a funcao de expiracao nao existe
-- e orcamento vencido nunca vira `expired`.
--
-- Down: recriar as quatro funcoes com CURRENT_DATE.


-- aprovacao pelo link publico (era 1 usos de CURRENT_DATE, agora 0)
CREATE OR REPLACE FUNCTION public.apply_local_quote_approval_response_core_20261013(_token text, _response text, _response_notes text, _signer_name text, _signer_document text, _signature_data_url text, _signer_ip text, _signer_user_agent text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'vault', 'extensions'
AS $function$
DECLARE
  v_token public.quote_approval_tokens%ROWTYPE;
  v_quote public.quotes%ROWTYPE;
  v_now timestamptz;
  v_evidence jsonb;
  v_key_id uuid;
  v_hmac_key text;
  v_quote_snapshot jsonb;
  v_quote_snapshot_sha256 text;
BEGIN
  IF _response IS NULL OR _response NOT IN ('approved', 'rejected')
     OR length(_response_notes) > 2000
     OR length(_signer_ip) > 64
     OR length(_signer_user_agent) > 512 THEN
    RAISE EXCEPTION 'Resposta inválida.' USING ERRCODE = '22023';
  END IF;

  SELECT q.* INTO v_quote FROM public.quotes q
    JOIN public.quote_approval_tokens t ON q.id::text = t.quote_id
    WHERE t.token = _token FOR UPDATE OF q;
  IF NOT FOUND THEN RETURN false; END IF;
  SELECT * INTO v_token FROM public.quote_approval_tokens WHERE token = _token FOR UPDATE;
  v_now := clock_timestamp();
  IF NOT FOUND OR v_token.status <> 'active' OR v_token.responded_at IS NOT NULL
     OR (v_token.expires_at IS NOT NULL AND v_token.expires_at <= v_now)
     OR v_quote.seller_id <> v_token.seller_id OR v_quote.deleted_at IS NOT NULL
     OR NOT v_quote.is_latest_version OR v_quote.status NOT IN ('draft', 'pending', 'sent', 'viewed', 'revision') THEN
    RETURN false;
  END IF;
  IF v_quote.valid_until IS NOT NULL AND v_quote.valid_until::date < (now() AT TIME ZONE 'America/Sao_Paulo')::date THEN
    RETURN false;
  END IF;

  IF _signature_data_url IS NOT NULL THEN
    SELECT k.id, v.decrypted_secret INTO v_key_id, v_hmac_key
    FROM public.quote_approval_evidence_keys k
    JOIN vault.decrypted_secrets v ON v.name=k.vault_secret_name
    WHERE k.is_active
    ORDER BY v.updated_at DESC LIMIT 1;
    IF v_hmac_key IS NULL OR length(v_hmac_key) < 32 THEN
      RAISE EXCEPTION 'Evidência de assinatura não configurada.' USING ERRCODE = '55000';
    END IF;
  END IF;

  UPDATE public.quotes SET status = _response, client_response = _response,
    client_response_at = v_now, client_response_notes = _response_notes
    WHERE id = v_quote.id;
  IF _signature_data_url IS NOT NULL THEN
    v_quote_snapshot := public.quote_approval_content_snapshot(v_quote.id);
    v_quote_snapshot_sha256 := encode(extensions.digest(convert_to(v_quote_snapshot::text, 'UTF8'), 'sha256'), 'hex');
    v_evidence := jsonb_build_object(
      'version', 1,
      'quote_id', v_quote.id,
      'quote_number', v_quote.quote_number,
      'quote_version', v_quote.version,
      'quote_snapshot', v_quote_snapshot,
      'quote_snapshot_sha256', v_quote_snapshot_sha256,
      'token_sha256', encode(extensions.digest(convert_to(_token, 'UTF8'), 'sha256'), 'hex'),
      'response', _response,
      'signer_name', _signer_name,
      'signer_document_sha256', encode(extensions.digest(convert_to(_signer_document, 'UTF8'), 'sha256'), 'hex'),
      'signed_at', v_now,
      'signer_ip', COALESCE(NULLIF(btrim(_signer_ip), ''), 'unknown'),
      'signer_user_agent', COALESCE(NULLIF(btrim(_signer_user_agent), ''), 'unknown'),
      'signature_image_sha256', encode(extensions.digest(convert_to(_signature_data_url, 'UTF8'), 'sha256'), 'hex')
    );
  END IF;
  UPDATE public.quote_approval_tokens SET
    status = 'responded', response = _response, response_notes = _response_notes,
    responded_at = v_now, updated_at = v_now,
    signer_name = _signer_name, signer_document = _signer_document,
    signer_ip = CASE WHEN _signature_data_url IS NOT NULL THEN COALESCE(NULLIF(btrim(_signer_ip), ''), 'unknown') END,
    signer_user_agent = CASE WHEN _signature_data_url IS NOT NULL THEN COALESCE(NULLIF(btrim(_signer_user_agent), ''), 'unknown') END,
    signed_at = CASE WHEN _signature_data_url IS NOT NULL THEN v_now END,
    signature_data_url = _signature_data_url,
    signature_evidence = v_evidence,
    signature_key_id = v_key_id,
    signature_algorithm = CASE WHEN _signature_data_url IS NOT NULL THEN 'hmac-sha256-v1' END,
    signature_hash = CASE WHEN _signature_data_url IS NOT NULL
      THEN encode(extensions.hmac(convert_to(v_evidence::text, 'UTF8'), convert_to(v_hmac_key, 'UTF8'), 'sha256'), 'hex') END
    WHERE id = v_token.id;
  INSERT INTO public.quote_history(quote_id, user_id, action, description)
    VALUES (v_quote.id, v_quote.seller_id, 'public_response',
      CASE _response WHEN 'approved' THEN 'Orçamento aprovado pelo link público.'
      ELSE 'Orçamento recusado pelo link público.' END);
  RETURN true;
END;
$function$;


-- leitura do orcamento pelo link publico (era 1 usos de CURRENT_DATE, agora 0)
CREATE OR REPLACE FUNCTION public.get_public_quote_approval(_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_token_id uuid;
  v_payload jsonb;
BEGIN
  SELECT t.id, jsonb_build_object(
    'quote_number', q.quote_number,
    'client_name', q.client_name,
    'total', q.total,
    'valid_until', q.valid_until,
    'status', t.status,
    'response', t.response,
    'responded_at', t.responded_at,
    'payment_terms', to_jsonb(q)->'payment_terms',
    'delivery_time', to_jsonb(q)->'delivery_time',
    'shipping_cost', to_jsonb(q)->'shipping_cost',
    'notes', to_jsonb(q)->'notes',
    'items', public.quote_approval_public_items(q.id),
    -- EDG-29: a observacao registrada pelo cliente precisa voltar na leitura,
    -- senao ele responde e, ao reabrir o link, nao ve o motivo que escreveu.
    'response_notes', t.response_notes,
    -- EDG-29: contato comercial de quem montou o orcamento (vendedor da PA).
    'seller', CASE WHEN p.user_id IS NULL THEN NULL ELSE
      jsonb_build_object('name', COALESCE(p.full_name, p.email), 'email', p.email, 'phone', p.phone)
    END
  ) INTO v_token_id, v_payload
  FROM public.quote_approval_tokens t
  JOIN public.quotes q ON q.id::text = t.quote_id AND q.seller_id = t.seller_id
  LEFT JOIN public.profiles p ON p.user_id = q.seller_id
  WHERE t.token = _token AND t.status IN ('active', 'responded')
    AND (t.expires_at IS NULL OR t.expires_at > statement_timestamp())
    AND q.deleted_at IS NULL AND q.is_latest_version
    AND (q.valid_until IS NULL OR q.valid_until::date >= (now() AT TIME ZONE 'America/Sao_Paulo')::date)
  ORDER BY t.created_at DESC, t.id
  LIMIT 1
  FOR UPDATE OF t;

  IF v_token_id IS NULL THEN
    RETURN NULL;
  END IF;

  UPDATE public.quote_approval_tokens
  SET viewed_at = COALESCE(viewed_at, clock_timestamp())
  WHERE id = v_token_id;

  RETURN v_payload;
END;
$function$;


-- validade da nova versao do pedido Sicoob (era 1 usos de CURRENT_DATE, agora 0)
CREATE OR REPLACE FUNCTION public.reorder_sicoob_quote_as_quote(p_quote_id uuid, p_items jsonb, p_idempotency_key text, p_actor_id uuid, p_request_hash text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_source public.quotes%ROWTYPE;
  v_existing public.sicoob_quote_reorder_requests%ROWTYPE;
  v_item jsonb;
  v_source_item public.quote_items%ROWTYPE;
  v_quote_id uuid;
  v_quote_item_id uuid;
  v_personalization jsonb;
  v_total numeric(14,2) := 0;
  v_sort_order integer := 0;
  v_valid_until timestamptz;
BEGIN
  IF p_actor_id IS NULL OR p_quote_id IS NULL
     OR length(trim(COALESCE(p_idempotency_key, ''))) NOT BETWEEN 8 AND 128
     OR COALESCE(p_request_hash, '') !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Parâmetros de recompra inválidos.';
  END IF;
  v_valid_until := public.sicoob_assert_current_reorder_items(p_items);

  SELECT * INTO v_source FROM public.quotes q WHERE q.id = p_quote_id FOR SHARE;
  IF NOT FOUND OR v_source.status::text NOT IN ('approved', 'approved_singular', 'converted')
     OR COALESCE(v_source.is_latest_version, true) IS NOT TRUE
     OR v_source.deleted_at IS NOT NULL THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Somente orçamento aprovado e vigente pode iniciar uma recompra.';
  END IF;
  IF v_source.seller_id IS DISTINCT FROM p_actor_id
     AND NOT public.can_manage_quote_scope(p_actor_id, p_quote_id) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Você não pode refazer este orçamento.';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE user_id = p_actor_id AND is_active IS TRUE AND deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'O usuário não possui perfil ativo.';
  END IF;
  IF jsonb_array_length(p_items) IS DISTINCT FROM (
       SELECT count(*)::integer FROM public.quote_items WHERE quote_id = p_quote_id
     ) OR jsonb_array_length(p_items) IS DISTINCT FROM (
       SELECT count(DISTINCT item ->> 'source_order_item_id')::integer
       FROM jsonb_array_elements(p_items) source(item)
     ) THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'A recompra deve representar cada item do orçamento uma única vez.';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(
    p_actor_id::text || ':' || p_quote_id::text || ':' || trim(p_idempotency_key), 0
  ));
  SELECT * INTO v_existing FROM public.sicoob_quote_reorder_requests
  WHERE actor_id = p_actor_id AND source_quote_id = p_quote_id
    AND idempotency_key = trim(p_idempotency_key);
  IF FOUND THEN
    IF v_existing.payload_hash IS DISTINCT FROM p_request_hash THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'A chave de idempotência já foi usada com conteúdo diferente.';
    END IF;
    RETURN v_existing.quote_id;
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items)
  LOOP
    SELECT * INTO v_source_item FROM public.quote_items
    WHERE id = (v_item ->> 'source_order_item_id')::uuid AND quote_id = p_quote_id;
    IF NOT FOUND
       OR v_source_item.product_id IS DISTINCT FROM (v_item ->> 'product_id')
       OR v_source_item.quantity IS DISTINCT FROM (v_item ->> 'quantity')::integer
       OR NULLIF(v_source_item.source_variant_id, '') IS DISTINCT FROM NULLIF(v_item ->> 'source_variant_id', '') THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'O item não corresponde ao orçamento de origem.';
    END IF;
    v_total := v_total + (v_item ->> 'quantity')::integer * (v_item ->> 'unit_price')::numeric;
    SELECT v_total + COALESCE(sum((personalization ->> 'total_cost')::numeric), 0)
      INTO v_total
      FROM jsonb_array_elements(COALESCE(v_item -> 'personalizations', '[]'::jsonb)) source(personalization);
  END LOOP;

  PERFORM set_config('app.sicoob_reorder_operation', 'create', true);
  INSERT INTO public.quotes (
    client_id, client_name, client_email, client_phone, client_company, client_cnpj,
    seller_id, status, subtotal, total, notes, organization_id, pa_id, singular_id,
    payment_terms, delivery_time, shipping_type, shipping_cost, valid_until,
    reorder_source_quote_id, catalog_revalidated_at, catalog_valid_until,
    catalog_stock_is_reserved, reorder_price_changed_items
  ) VALUES (
    v_source.client_id, v_source.client_name, v_source.client_email, v_source.client_phone,
    v_source.client_company, v_source.client_cnpj, p_actor_id, 'draft', v_total, v_total,
    format('Recompra do orçamento Sicoob #%s. Preço, mínimo e estoque reconsultados; disponibilidade não reservada.', v_source.quote_number),
    v_source.organization_id, v_source.pa_id, v_source.singular_id,
    v_source.payment_terms, v_source.delivery_time, v_source.shipping_type, v_source.shipping_cost,
    (now() AT TIME ZONE 'America/Sao_Paulo')::date + 7, p_quote_id, statement_timestamp(), v_valid_until, false,
    (SELECT count(*) FROM jsonb_array_elements(p_items) source(item)
     WHERE COALESCE((item ->> 'price_changed')::boolean, false))
  ) RETURNING id INTO v_quote_id;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items)
  LOOP
    INSERT INTO public.quote_items (
      quote_id, product_id, product_name, product_sku, product_image_url,
      quantity, unit_price, color_name, color_hex, size_code,
      source_variant_id, source_variant_sku, catalog_checked_at, sort_order,
      catalog_available_stock, catalog_minimum_quantity, catalog_valid_until,
      historical_unit_price, price_changed, catalog_stock_is_reserved
    ) VALUES (
      v_quote_id, v_item ->> 'product_id', v_item ->> 'product_name',
      NULLIF(v_item ->> 'product_sku', ''), NULLIF(v_item ->> 'product_image_url', ''),
      (v_item ->> 'quantity')::integer, (v_item ->> 'unit_price')::numeric,
      NULLIF(v_item ->> 'color_name', ''), NULLIF(v_item ->> 'color_hex', ''),
      NULLIF(v_item ->> 'size_code', ''), NULLIF(v_item ->> 'source_variant_id', ''),
      NULLIF(v_item ->> 'source_variant_sku', ''), (v_item ->> 'catalog_checked_at')::timestamptz,
      v_sort_order, (v_item ->> 'available_stock')::integer,
      (v_item ->> 'minimum_quantity')::integer, (v_item ->> 'catalog_valid_until')::timestamptz,
      NULLIF(v_item ->> 'historical_unit_price', '')::numeric,
      COALESCE((v_item ->> 'price_changed')::boolean, false), false
    ) RETURNING id INTO v_quote_item_id;

    FOR v_personalization IN
      SELECT value FROM jsonb_array_elements(COALESCE(v_item -> 'personalizations', '[]'::jsonb))
    LOOP
      INSERT INTO public.quote_item_personalizations (
        quote_item_id, technique_id, technique_name, colors_count, width_cm, height_cm,
        personalized_quantity, unit_cost, setup_cost, total_cost, notes, catalog_checked_at
      ) VALUES (
        v_quote_item_id, v_personalization ->> 'technique_id', v_personalization ->> 'technique_name',
        (v_personalization ->> 'colors_count')::integer,
        NULLIF(v_personalization ->> 'width_cm', '')::numeric,
        NULLIF(v_personalization ->> 'height_cm', '')::numeric,
        (v_personalization ->> 'personalized_quantity')::integer,
        (v_personalization ->> 'unit_cost')::numeric,
        (v_personalization ->> 'setup_cost')::numeric,
        (v_personalization ->> 'total_cost')::numeric,
        'Arte histórica copiada como referência; exige nova validação de marca.',
        (v_personalization ->> 'catalog_checked_at')::timestamptz
      );
    END LOOP;
    v_sort_order := v_sort_order + 1;
  END LOOP;

  INSERT INTO public.sicoob_quote_reorder_requests (
    actor_id, source_quote_id, idempotency_key, payload_hash, quote_id
  ) VALUES (p_actor_id, p_quote_id, trim(p_idempotency_key), p_request_hash, v_quote_id);

  INSERT INTO public.quote_history (quote_id, user_id, action, description, metadata)
  VALUES (
    v_quote_id, p_actor_id, 'created', 'Recompra criada com nova consulta ao catálogo.',
    jsonb_build_object(
      'source_quote_id', p_quote_id,
      'catalog_valid_until', v_valid_until,
      'stock_is_reserved', false
    )
  );
  RETURN v_quote_id;
END;
$function$;


-- expiracao automatica (SIC-056) com o dia de Brasilia
CREATE OR REPLACE FUNCTION public.expirar_orcamentos_vencidos()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_qtd integer;
BEGIN
  -- O guard vigente (guard_quote_governance_write) recusa mudar `status` fora
  -- de fluxo autorizado. Esta rotina é o fluxo autorizado da expiração: abre a
  -- exceção dela e só dela, pelo nome da função de origem.
  PERFORM set_config('app.quote_governance_write', 'true', true);

  WITH alvo AS (
    UPDATE public.quotes q
       SET status = 'expired',
           updated_at = now()
     WHERE q.valid_until IS NOT NULL
       AND q.valid_until::date < (now() AT TIME ZONE 'America/Sao_Paulo')::date
       AND q.deleted_at IS NULL
       AND COALESCE(q.is_latest_version, true)
       AND q.status::text IN ('sent', 'viewed', 'pending')
    RETURNING q.id, q.seller_id
  ), hist AS (
    INSERT INTO public.quote_history (quote_id, user_id, action, description)
    SELECT a.id, a.seller_id, 'expired',
           'Orçamento expirado automaticamente por atingir a data de validade.'
      FROM alvo a
    RETURNING 1
  )
  SELECT count(*) INTO v_qtd FROM alvo;

  RETURN COALESCE(v_qtd, 0);
END;
$$;

REVOKE ALL ON FUNCTION public.expirar_orcamentos_vencidos() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.expirar_orcamentos_vencidos() TO service_role;

COMMENT ON FUNCTION public.expirar_orcamentos_vencidos() IS
  'SIC-056: marca como expired os orcamentos vigentes que passaram de valid_until (dia de Brasilia).';

-- Agendamento diario, idempotente. Roda as 00:15 de Brasilia (03:15 UTC).
DO $agenda$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule(jobid)
      FROM cron.job WHERE jobname = 'expirar-orcamentos-vencidos';
    PERFORM cron.schedule(
      'expirar-orcamentos-vencidos',
      '15 3 * * *',
      'SELECT public.expirar_orcamentos_vencidos();'
    );
  END IF;
END;
$agenda$;
