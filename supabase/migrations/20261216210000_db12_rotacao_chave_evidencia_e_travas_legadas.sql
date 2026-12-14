-- DB-12: a rotação da chave de evidência de aceite existia, mas ninguém sabia quando
-- trocá-la. A tabela quote_approval_evidence_keys guarda só o nome do segredo no Vault;
-- o estado da chave (quando foi trocada, por quem) não ficava em lugar nenhum auditável.
--
-- SIC-006: as três tabelas legadas de hierarquia (singulares, pa_singularidades,
-- pontos_atendimento) estão vazias em produção, sem leitor nem escritor no código, mas
-- ainda aceitam INSERT/UPDATE/DELETE de `authenticated`. Alguém pode cadastrar a PA na
-- tabela errada — exatamente o risco descrito. O DROP continua pendente de decisão do
-- dono; aqui a escrita é travada para o modelo vivo ser o único caminho.

-- 1. Rastro da rotação (DB-12). Nada é gravado pela RPC de assinatura: só a rotação.
CREATE TABLE public.quote_approval_evidence_key_rotations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key_id uuid NOT NULL REFERENCES public.quote_approval_evidence_keys(id) ON DELETE RESTRICT,
  vault_secret_name text NOT NULL,
  rotated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  rotated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  origem text NOT NULL,
  CONSTRAINT quote_approval_evidence_key_rotations_origem_check CHECK (
    (origem IN ('manual', 'cron'))
    AND ((origem = 'manual' AND rotated_by IS NOT NULL) OR (origem = 'cron'))
  )
);

CREATE INDEX quote_approval_evidence_key_rotations_key_idx
  ON public.quote_approval_evidence_key_rotations(key_id, rotated_at DESC);

ALTER TABLE public.quote_approval_evidence_key_rotations ENABLE ROW LEVEL SECURITY;

CREATE POLICY deny_non_service_role ON public.quote_approval_evidence_key_rotations
  AS RESTRICTIVE FOR ALL TO PUBLIC USING (false);

REVOKE ALL ON TABLE public.quote_approval_evidence_key_rotations FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.quote_approval_evidence_key_rotations TO service_role;

COMMENT ON TABLE public.quote_approval_evidence_key_rotations IS
  'DB-12: histórico de rotação da chave HMAC que assina a evidência de aceite. A chave ativa é a única com is_active em quote_approval_evidence_keys.';

-- A rotação passa a registrar quem trocou. p_origem tem DEFAULT para que a chamada
-- antiga de 1 argumento continue válida; a versão de 1 argumento é removida para não
-- sobrar um caminho sem auditoria.
DROP FUNCTION IF EXISTS public.rotate_quote_approval_evidence_key(text);

CREATE OR REPLACE FUNCTION public.rotate_quote_approval_evidence_key(
  p_vault_secret_name text,
  p_origem text DEFAULT 'manual'
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'vault'
AS $function$
DECLARE
  v_id uuid;
  v_secret text;
BEGIN
  IF p_vault_secret_name !~ '^quote_approval_evidence_hmac_v[0-9]+$' THEN
    RAISE EXCEPTION 'Nome de versão de chave inválido.' USING ERRCODE='22023';
  END IF;
  IF p_origem NOT IN ('manual', 'cron') THEN
    RAISE EXCEPTION 'Origem de rotação inválida.' USING ERRCODE='22023';
  END IF;
  IF p_origem = 'manual' AND NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'acesso negado' USING ERRCODE='42501';
  END IF;
  IF p_origem = 'cron' AND current_user NOT IN ('postgres','service_role','supabase_admin') THEN
    RAISE EXCEPTION 'acesso negado' USING ERRCODE='42501';
  END IF;
  SELECT decrypted_secret INTO v_secret FROM vault.decrypted_secrets
    WHERE name=p_vault_secret_name ORDER BY updated_at DESC LIMIT 1;
  IF v_secret IS NULL OR length(v_secret)<32 THEN
    RAISE EXCEPTION 'A nova chave não existe no Vault ou é curta.' USING ERRCODE='55000';
  END IF;
  LOCK TABLE public.quote_approval_evidence_keys IN EXCLUSIVE MODE;
  IF EXISTS (SELECT 1 FROM public.quote_approval_evidence_keys WHERE vault_secret_name=p_vault_secret_name) THEN
    RAISE EXCEPTION 'Esta versão de chave já foi registrada.' USING ERRCODE='23505';
  END IF;
  UPDATE public.quote_approval_evidence_keys
    SET is_active=false,retired_at=clock_timestamp() WHERE is_active;
  INSERT INTO public.quote_approval_evidence_keys(vault_secret_name,is_active)
    VALUES(p_vault_secret_name,true) RETURNING id INTO v_id;
  INSERT INTO public.quote_approval_evidence_key_rotations(key_id,vault_secret_name,rotated_by,origem)
    VALUES(v_id,p_vault_secret_name,auth.uid(),p_origem);
  RETURN v_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.rotate_quote_approval_evidence_key(text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.rotate_quote_approval_evidence_key(text,text) FROM anon;
GRANT EXECUTE ON FUNCTION public.rotate_quote_approval_evidence_key(text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rotate_quote_approval_evidence_key(text,text) TO service_role;

COMMENT ON FUNCTION public.rotate_quote_approval_evidence_key(text,text) IS
  'DB-12: aposenta a chave ativa e ativa p_vault_secret_name. p_origem=manual exige is_admin; p_origem=cron só roda como postgres/service_role. Registra a rotação.';

-- Diagnóstico para a tela admin: idade da chave ativa e uso recente.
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
$function$;

REVOKE ALL ON FUNCTION public.verificar_evidencia_aprovacao() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.verificar_evidencia_aprovacao() FROM anon;
GRANT EXECUTE ON FUNCTION public.verificar_evidencia_aprovacao() TO authenticated;

REVOKE ALL ON FUNCTION public.verificar_evidencia_aprovacao() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.verificar_evidencia_aprovacao() FROM anon;
GRANT EXECUTE ON FUNCTION public.verificar_evidencia_aprovacao() TO authenticated;

COMMENT ON FUNCTION public.verificar_evidencia_aprovacao() IS
  'DB-12: estado da chave HMAC de evidência de aceite — idade, validade do segredo e uso recente. Exige is_admin(auth.uid()).';

-- 2. Rotação automática: a cada dia verifica a idade e avisa; só troca se existir uma
-- próxima chave preparada no Vault (quote_approval_evidence_hmac_vN). Nada de inventar
-- segredo dentro do banco.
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
$function$;

REVOKE ALL ON FUNCTION public.checar_rotacao_chave_evidencia() FROM PUBLIC, anon, authenticated;

COMMENT ON FUNCTION public.checar_rotacao_chave_evidencia() IS
  'DB-12: roda por cron. Com 180+ dias de chave ativa, ativa a próxima versão preparada no Vault; sem versão pronta, só registra WARNING.';

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'quote-approval-evidence-key-rotation') THEN
      PERFORM cron.unschedule('quote-approval-evidence-key-rotation');
    END IF;
    PERFORM cron.schedule(
      'quote-approval-evidence-key-rotation',
      '15 5 * * *',
      $cron$SELECT public.checar_rotacao_chave_evidencia();$cron$
    );
  END IF;
END
$$;

-- 3. SIC-006: trava a escrita das tabelas legadas. A leitura reconciliada e o
-- comentário LEGADO já existem; o que faltava era impedir cadastro na tabela errada.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.singulares FROM authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.pa_singularidades FROM authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.pontos_atendimento FROM authenticated;

DROP POLICY IF EXISTS "Admins can manage singulares" ON public.singulares;

CREATE POLICY legado_somente_leitura ON public.singulares
  AS RESTRICTIVE FOR INSERT TO PUBLIC WITH CHECK (false);
CREATE POLICY legado_sem_update ON public.singulares
  AS RESTRICTIVE FOR UPDATE TO PUBLIC USING (false);
CREATE POLICY legado_sem_delete ON public.singulares
  AS RESTRICTIVE FOR DELETE TO PUBLIC USING (false);

COMMENT ON POLICY legado_somente_leitura ON public.singulares IS
  'SIC-006: singulares é legado vazio; a singular viva é cooperativas. Escrita só por service_role (BYPASSRLS).';
