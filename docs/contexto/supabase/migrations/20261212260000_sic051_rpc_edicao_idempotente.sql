-- SIC-051: a criação do orçamento já é idempotente, mas a EDIÇÃO não era.
-- Um duplo clique, um retry do navegador ou uma resposta perdida entre o
-- UPDATE e a resposta deixavam o vendedor com "erro ao salvar" e itens
-- duplicados quando ele tentava de novo (a RPC antiga não tinha como
-- reconhecer a repetição).
--
-- Esta RPC fecha o contrato: a edição aceita uma chave de idempotência por
-- conteúdo enviado. A mesma chave com o mesmo conteúdo devolve o orçamento já
-- gravado, sem reexecutar nenhuma escrita; a mesma chave com conteúdo diferente
-- é recusada. Sem chave (chamadas antigas) o comportamento é idêntico ao de
-- antes, então nada quebra durante a transição.
DROP FUNCTION IF EXISTS public.update_quote_atomic_idempotent_attested(jsonb, jsonb, uuid, integer, jsonb, uuid);

CREATE FUNCTION public.update_quote_atomic_idempotent_attested(
  p_quote jsonb,
  p_items jsonb,
  p_quote_id uuid,
  p_expected_row_version integer,
  p_history jsonb DEFAULT '[]'::jsonb,
  p_idempotency_key uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_attestation_id uuid := NULLIF(p_quote ->> 'price_attestation_id', '')::uuid;
  v_quote jsonb := p_quote - 'price_attestation_id';
  v_history jsonb := COALESCE(p_history, '[]'::jsonb);
  v_actor_id uuid := auth.uid();
  v_payload_hash text;
  v_legacy_hash text;
  v_existing public.quote_save_idempotency%ROWTYPE;
  v_result jsonb;
BEGIN
  IF p_quote_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'A edição do orçamento precisa do identificador.';
  END IF;
  IF jsonb_typeof(v_quote) IS DISTINCT FROM 'object'
     OR jsonb_typeof(COALESCE(p_items, '[]'::jsonb)) IS DISTINCT FROM 'array'
     OR v_history IS NULL
     OR jsonb_typeof(v_history) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Cabeçalho, itens ou histórico do orçamento são inválidos.';
  END IF;

  IF p_idempotency_key IS NOT NULL THEN
    IF v_actor_id IS NULL THEN
      RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Usuário autenticado é obrigatório.';
    END IF;
    v_payload_hash := encode(
      extensions.digest(
        p_quote_id::text || E'\x1f' || v_quote::text || E'\x1f'
          || COALESCE(p_items, '[]'::jsonb)::text || E'\x1f' || v_history::text,
        'sha256'
      ),
      'hex'
    );
    v_legacy_hash := md5(v_quote::text || ':' || COALESCE(p_items, '[]'::jsonb)::text);

    PERFORM pg_advisory_xact_lock(
      hashtextextended('quote-save:' || v_actor_id::text || ':' || p_idempotency_key::text, 0)
    );

    SELECT * INTO v_existing
      FROM public.quote_save_idempotency
     WHERE actor_id = v_actor_id
       AND idempotency_key = p_idempotency_key;
    IF FOUND THEN
      IF v_existing.quote_id IS DISTINCT FROM p_quote_id
         OR (length(v_existing.payload_hash) = 32 AND v_existing.payload_hash IS DISTINCT FROM v_legacy_hash)
         OR (length(v_existing.payload_hash) = 64 AND v_existing.payload_hash IS DISTINCT FROM v_payload_hash) THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'A chave de idempotência já foi usada com conteúdo diferente.';
      END IF;
      SELECT to_jsonb(q) INTO v_result
        FROM public.quotes q
       WHERE q.id = p_quote_id;
      IF v_result IS NULL THEN
        RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'O orçamento associado à chave de idempotência não está disponível.';
      END IF;
      RETURN v_result;
    END IF;
  END IF;

  IF v_attestation_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'O orçamento precisa de um atestado de preço do catálogo.';
  END IF;

  PERFORM public.consume_quote_price_attestation(
    v_attestation_id, v_actor_id, p_quote_id, p_expected_row_version,
    v_quote, p_items, v_history
  );
  PERFORM set_config('app.quote_price_attestation_id', v_attestation_id::text, true);

  v_result := public.save_quote_atomic(
    v_quote, p_items, p_quote_id, p_expected_row_version, v_history
  );

  IF p_idempotency_key IS NOT NULL THEN
    INSERT INTO public.quote_save_idempotency (actor_id, idempotency_key, payload_hash, quote_id)
    VALUES (v_actor_id, p_idempotency_key, v_payload_hash, p_quote_id)
    ON CONFLICT (actor_id, idempotency_key) DO NOTHING;
  END IF;

  RETURN v_result;
END;
$function$;

COMMENT ON FUNCTION public.update_quote_atomic_idempotent_attested(jsonb, jsonb, uuid, integer, jsonb, uuid) IS
  'Edição atômica e idempotente do orçamento: mesma chave + mesmo conteúdo devolve o orçamento gravado sem nova escrita.';

REVOKE ALL ON FUNCTION public.update_quote_atomic_idempotent_attested(jsonb, jsonb, uuid, integer, jsonb, uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_quote_atomic_idempotent_attested(jsonb, jsonb, uuid, integer, jsonb, uuid)
  TO authenticated;
