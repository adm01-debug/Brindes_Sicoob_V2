-- A-07 (P1): "Esqueci minha senha" voltou a ser recusado para quem ainda não
-- fez login. A policy original `criar_solicitacao_pendente`
-- (20260916180000_create_password_reset_requests.sql) era FOR INSERT TO anon,
-- authenticated; a consolidacao de policies permissivas
-- (20261007233000_consolidate_permissive_rls_policies.sql) recriou o INSERT
-- como TO public e uma passada posterior restringiu os papeis para
-- authenticated/service_role -- o anon ficou de fora. Em producao a policy
-- `sicoob_merged_970ee2fa70918a82_insert` tem roles {authenticated,service_role},
-- entao o INSERT de /auth (ForgotPasswordForm -> createRequest, sem sessao)
-- falha com 42501 e a solicitacao nunca e gravada.
--
-- Correcao minima: policy dedicada ao anon, com o MESMO WITH CHECK de antes
-- (so o estado pendente, sem revisor e sem vinculo de usuario), de modo que um
-- payload manipulado continue proibido de se auto-aprovar. A policy dos papeis
-- logados nao e tocada.

DROP POLICY IF EXISTS "anon_cria_solicitacao_reset_pendente" ON public.password_reset_requests;
CREATE POLICY "anon_cria_solicitacao_reset_pendente" ON public.password_reset_requests
FOR INSERT TO anon
WITH CHECK (status = 'pending' AND reviewed_at IS NULL AND reviewed_by IS NULL AND user_id IS NULL);

COMMENT ON POLICY "anon_cria_solicitacao_reset_pendente" ON public.password_reset_requests IS
  'A-07: permite que quem esqueceu a senha (sem sessao) registre o pedido; so o estado pendente, sem revisor e sem user_id.';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'password_reset_requests'
      AND policyname = 'anon_cria_solicitacao_reset_pendente'
      AND cmd = 'INSERT'
      AND 'anon' = ANY (roles::text[])
  ) THEN
    RAISE EXCEPTION 'A-07: policy de INSERT para anon nao foi criada';
  END IF;
  IF NOT has_table_privilege('anon', 'public.password_reset_requests', 'INSERT') THEN
    RAISE EXCEPTION 'A-07: anon sem GRANT INSERT em password_reset_requests';
  END IF;
END $$;

-- Down (manual): DROP POLICY IF EXISTS "anon_cria_solicitacao_reset_pendente" ON public.password_reset_requests;
