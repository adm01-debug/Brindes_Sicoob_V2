CREATE OR REPLACE FUNCTION public.verificar_evidencia_aprovacao()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_atual record;
  v_ultima timestamptz;
  v_assinados bigint;
  v_ultimo_assinado timestamptz;
  v_dias integer;
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'acesso negado' USING ERRCODE='42501';
  END IF;

  SELECT k.id, k.vault_secret_name, k.activated_at,
         (v.id IS NOT NULL) AS segredo_existe,
         COALESCE(length(v.decrypted_secret), 0) AS tamanho_segredo
    INTO v_atual
    FROM public.quote_approval_evidence_keys k
    LEFT JOIN vault.decrypted_secrets v ON v.name = k.vault_secret_name
   WHERE k.is_active
   LIMIT 1;

  SELECT max(r.rotated_at) INTO v_ultima FROM public.quote_approval_evidence_key_rotations r;
  SELECT count(*), max(COALESCE(t.signed_at, t.responded_at))
    INTO v_assinados, v_ultimo_assinado
    FROM public.quote_approval_tokens t
   WHERE t.signature_key_id IS NOT NULL;

  v_dias := CASE WHEN v_atual.id IS NULL THEN NULL
                 ELSE floor(extract(epoch FROM (clock_timestamp() - v_atual.activated_at)) / 86400)::integer END;

  RETURN jsonb_build_object(
    'gerado_em', clock_timestamp(),
    'chave_ativa', CASE WHEN v_atual.id IS NULL THEN NULL ELSE jsonb_build_object(
      'id', v_atual.id,
      'vault_secret_name', v_atual.vault_secret_name,
      'ativada_em', v_atual.activated_at,
      'dias_ativa', v_dias,
      'segredo_existe', v_atual.segredo_existe,
      'segredo_valido', v_atual.tamanho_segredo >= 32,
      'vence_em_dias', 180 - COALESCE(v_dias, 0)
    ) END,
    'ultima_rotacao_em', v_ultima,
    'respostas_assinadas', v_assinados,
    'ultima_resposta_assinada_em', v_ultimo_assinado,
    'limite_rotacao_dias', 180,
    'precisa_rotacionar', (v_atual.id IS NULL OR COALESCE(v_dias, 0) >= 180 OR v_atual.tamanho_segredo < 32)
  );
END;
$function$
