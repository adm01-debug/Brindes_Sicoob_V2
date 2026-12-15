CREATE OR REPLACE FUNCTION public.checar_rotacao_chave_evidencia()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'vault'
AS $function$
DECLARE
  _atual record;
  _proxima text;
  _dias integer;
  _rotacionada uuid;
BEGIN
  SELECT k.vault_secret_name, k.activated_at INTO _atual
    FROM public.quote_approval_evidence_keys k
   WHERE k.is_active
   LIMIT 1;

  IF _atual.vault_secret_name IS NULL THEN
    RETURN jsonb_build_object('acao', 'nenhuma', 'motivo', 'sem chave ativa');
  END IF;

  _dias := floor(extract(epoch FROM (clock_timestamp() - _atual.activated_at)) / 86400)::integer;
  IF _dias < 180 THEN
    RETURN jsonb_build_object('acao', 'nenhuma', 'dias_ativa', _dias);
  END IF;

  -- Próxima versão preparada: maior sufixo numérico ainda não registrado.
  SELECT v.name INTO _proxima
    FROM vault.decrypted_secrets v
   WHERE v.name ~ '^quote_approval_evidence_hmac_v[0-9]+$'
     AND length(v.decrypted_secret) >= 32
     AND NOT EXISTS (SELECT 1 FROM public.quote_approval_evidence_keys k
                      WHERE k.vault_secret_name = v.name)
   ORDER BY v.updated_at DESC
   LIMIT 1;

  IF _proxima IS NULL THEN
    RAISE WARNING 'Chave de evidência com % dias e nenhuma versão pronta no Vault (quote_approval_evidence_hmac_vN).', _dias;
    RETURN jsonb_build_object('acao', 'aviso', 'dias_ativa', _dias, 'motivo', 'sem versao pronta no Vault');
  END IF;

  _rotacionada := public.rotate_quote_approval_evidence_key(_proxima, 'cron');
  RETURN jsonb_build_object('acao', 'rotacionada', 'key_id', _rotacionada, 'nome', _proxima, 'dias_ativa', _dias);
END;
$function$
