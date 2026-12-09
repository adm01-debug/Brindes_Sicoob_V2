-- webauthn_challenges: desafios de WebAuthn (passkeys) por usuario.
--
-- A tabela existe no banco desde antes desta migration, criada direto pela
-- Management API e sem nenhum arquivo no repositorio: `public.webauthn_challenges`,
-- RLS ligada, zero policies e zero grants para anon/authenticated. Por isso o
-- `Database RLS Scan` do Enterprise Compliance reprovava a `main`
-- (public.webauthn_challenges entre as tabelas sem policy).
--
-- Esta migration institucionaliza o schema que ja estava em producao, sem recriar
-- nem perder dado: `CREATE TABLE IF NOT EXISTS` reproduz colunas, defaults,
-- constraints e indices reais da tabela, e a policy segue o padrao do repo para
-- tabela interna (`20260928140600_rls_deny_all_internal_tables.sql`): RLS ligada,
-- nada visivel para anon/authenticated, apenas service_role (que bypassa RLS)
-- le e escreve os desafios.
--
-- Desafio WebAuthn e segredo de curta duracao (default de 5 minutos): nao pode
-- ser legivel pela sessao do usuario.

CREATE TABLE IF NOT EXISTS public.webauthn_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  challenge text NOT NULL,
  kind text NOT NULL CHECK (kind = ANY (ARRAY['registration'::text, 'authentication'::text])),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '5 minutes'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_webauthn_challenges_user
  ON public.webauthn_challenges USING btree (user_id, kind, expires_at);

ALTER TABLE public.webauthn_challenges ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS deny_non_service_role ON public.webauthn_challenges;
CREATE POLICY deny_non_service_role ON public.webauthn_challenges
  AS RESTRICTIVE FOR ALL TO PUBLIC USING (false);

REVOKE ALL ON TABLE public.webauthn_challenges FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.webauthn_challenges TO service_role;

COMMENT ON TABLE public.webauthn_challenges IS
  'Desafios WebAuthn (registration/authentication) por usuario. Acesso exclusivo de service_role; RLS nega anon e authenticated.';
