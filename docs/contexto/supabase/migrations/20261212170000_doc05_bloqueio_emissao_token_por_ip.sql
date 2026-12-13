-- DOC-05 (fatia final): bloqueia a EMISSAO/RENOVACAO do token para IP fora da
-- lista, nao so o acesso pos-login. Ate aqui (PR #638) a regra so reagia
-- depois que o GoTrue ja tinha autenticado e emitido o JWT: a edge
-- `validate-access` exige Authorization (Bearer) para rodar, ou seja, so
-- consulta `verificar_acesso_por_ip` DEPOIS que a sessao ja existe no
-- navegador. Os hooks nativos do Supabase Auth que rodam ANTES de mintar o
-- token (Custom Access Token, Password Verification) nao recebem o IP do
-- chamador no payload do evento (confirmado na doc oficial) -- so o hook de
-- "before-user-created" (cadastro, nao login) tem `metadata.ip_address`.
--
-- Desenho: a tela de login chama a nova edge `pre-login-ip-check` (publica,
-- sem JWT -- ainda nao existe sessao) ANTES de signInWithPassword. Essa edge
-- le o IP real do `x-forwarded-for` da chamada do navegador (confiavel, ao
-- contrario da chamada servidor-a-servidor que o GoTrue faria) e grava o
-- veredito nesta tabela, por email, com janela curta. O
-- `password_verification_hook` (configurado no Dashboard -- Etapa manual do
-- dono, nao e DDL) consulta esse veredito pelo `user_id` resolvido e rejeita
-- a emissao do token (`decision: reject`) quando a restricao estiver ativa e
-- nao houver veredito liberado e fresco -- fail-closed, igual ao resto do
-- DOC-05.

CREATE TABLE IF NOT EXISTS public.pre_login_ip_checks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email_normalizado text NOT NULL,
  ip text,
  allowed boolean NOT NULL,
  reason text NOT NULL,
  checked_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pre_login_ip_checks_email_checked_at
  ON public.pre_login_ip_checks (email_normalizado, checked_at DESC);

-- Tabela interna: RLS ligada, policy restritiva nega tudo para PUBLIC, so
-- service_role (edge pre-login-ip-check) le e escreve. Mesmo padrao de
-- webauthn_challenges (20260928140600_rls_deny_all_internal_tables.sql).
ALTER TABLE public.pre_login_ip_checks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS deny_non_service_role ON public.pre_login_ip_checks;
CREATE POLICY deny_non_service_role ON public.pre_login_ip_checks
  AS RESTRICTIVE FOR ALL TO PUBLIC USING (false);

REVOKE ALL ON TABLE public.pre_login_ip_checks FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.pre_login_ip_checks TO service_role;

COMMENT ON TABLE public.pre_login_ip_checks IS
  'DOC-05: veredito do IP coletado pela edge pre-login-ip-check antes do signInWithPassword, consumido por password_verification_hook para rejeitar a emissao do token. Janela curta (ver password_verification_hook); limpeza por pg_cron abaixo.';

-- Expira os registros (janela de uso e de ~90s; guardar mais que isso so
-- custa espaco). Roda a cada hora.
CREATE OR REPLACE FUNCTION public.limpar_pre_login_ip_checks()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  DELETE FROM public.pre_login_ip_checks WHERE checked_at < now() - interval '1 hour';
$$;

REVOKE ALL ON FUNCTION public.limpar_pre_login_ip_checks() FROM PUBLIC, anon, authenticated;

DO $block$
BEGIN
  PERFORM cron.unschedule(jobid)
  FROM cron.job
  WHERE jobname = 'limpar-pre-login-ip-checks';
END
$block$;

SELECT cron.schedule(
  'limpar-pre-login-ip-checks',
  '17 * * * *',
  $cron$SELECT public.limpar_pre_login_ip_checks();$cron$
);

DO $assert$
DECLARE
  v_job integer;
BEGIN
  SELECT count(*) INTO v_job FROM cron.job WHERE jobname = 'limpar-pre-login-ip-checks';
  IF v_job <> 1 THEN
    RAISE EXCEPTION 'Job limpar-pre-login-ip-checks não foi agendado (encontrado %)', v_job;
  END IF;
END
$assert$;

-- Hook de verificacao de senha: roda antes do token ser emitido/renovado no
-- fluxo de password grant. So recebe {user_id, valid} -- sem IP -- por isso
-- consulta o veredito ja coletado em pre_login_ip_checks.
CREATE OR REPLACE FUNCTION public.password_verification_hook(event jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := (event->>'user_id')::uuid;
  v_email text;
  cfg public.access_security_settings;
  veredito public.pre_login_ip_checks;
BEGIN
  -- Senha invalida: deixa o proprio GoTrue tratar (nao e assunto de IP).
  IF (event->>'valid') IS DISTINCT FROM 'true' THEN
    RETURN jsonb_build_object('decision', 'continue');
  END IF;

  SELECT * INTO cfg FROM public.access_security_settings ORDER BY updated_at DESC LIMIT 1;
  IF cfg IS NULL OR NOT (cfg.ip_whitelist_enabled OR cfg.city_whitelist_enabled) THEN
    RETURN jsonb_build_object('decision', 'continue');
  END IF;

  SELECT email INTO v_email FROM auth.users WHERE id = v_user_id;
  IF v_email IS NULL THEN
    RETURN jsonb_build_object('decision', 'continue');
  END IF;

  SELECT * INTO veredito
    FROM public.pre_login_ip_checks
    WHERE email_normalizado = lower(btrim(v_email))
      AND checked_at > now() - interval '90 seconds'
    ORDER BY checked_at DESC
    LIMIT 1;

  IF veredito IS NULL THEN
    -- Restricao ativa e sem veredito recente: a tela oficial sempre chama
    -- pre-login-ip-check antes do signIn, entao a ausencia indica bypass
    -- (chamada direta a API) ou latencia extrema -- falha fechada.
    RETURN jsonb_build_object(
      'decision', 'reject',
      'message', 'Nao foi possivel confirmar seu IP de acesso. Tente novamente pela tela de login.',
      'should_logout_user', true
    );
  END IF;

  IF NOT veredito.allowed THEN
    RETURN jsonb_build_object(
      'decision', 'reject',
      'message', 'Seu IP ou localizacao nao esta autorizado a acessar o sistema.',
      'should_logout_user', true
    );
  END IF;

  RETURN jsonb_build_object('decision', 'continue');
END;
$$;

COMMENT ON FUNCTION public.password_verification_hook(jsonb) IS
  'DOC-05: rejeita a emissao do token de login por senha quando o veredito de pre_login_ip_checks (coletado pela edge pre-login-ip-check) nao autorizar o IP, ou nao existir veredito fresco com a restricao ativa. Precisa ser selecionada como Password Verification Hook no Dashboard (Authentication > Hooks) -- passo manual, nao e DDL.';

GRANT EXECUTE ON FUNCTION public.password_verification_hook(jsonb) TO supabase_auth_admin;
GRANT USAGE ON SCHEMA public TO supabase_auth_admin;
REVOKE EXECUTE ON FUNCTION public.password_verification_hook(jsonb) FROM authenticated, anon, PUBLIC;
