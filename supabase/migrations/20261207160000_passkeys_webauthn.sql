-- PLC-48 / DOC-13 / FE-161 / ADM-20 / DB-30: base de dados do login por passkey.
--
-- Causa raiz: a migration 20251231124614 criou public.user_passkeys, mas nunca foi
-- aplicada (producao responde PGRST205 "Could not find the table"), e nenhuma edge
-- existia para emitir desafio nem verificar assinatura. O hook useWebAuthn devolvia
-- valores fixos e a aba "Passkeys" da Central de Seguranca anunciava um login
-- biometrico que nao funcionava.
--
-- Esta migration cria a tabela idempotentemente, com as colunas que o verificador
-- WebAuthn precisa (chave publica em COSE, contador, transports) e o registro de
-- desafio de uso unico, sem o qual a assinatura nao prova nada.

CREATE TABLE IF NOT EXISTS public.user_passkeys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  credential_id text NOT NULL UNIQUE,
  public_key text NOT NULL,
  counter bigint NOT NULL DEFAULT 0,
  device_name text,
  transports text[],
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_user_passkeys_user_id ON public.user_passkeys(user_id);

-- Desafio de uso unico. Guardar no banco (e nao no cliente) e o que impede replay:
-- o servidor gera, o cliente assina, o servidor consome uma vez so.
CREATE TABLE IF NOT EXISTS public.webauthn_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  challenge text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('registration', 'authentication')),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '5 minutes',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_webauthn_challenges_user
  ON public.webauthn_challenges(user_id, kind, expires_at);

ALTER TABLE public.user_passkeys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webauthn_challenges ENABLE ROW LEVEL SECURITY;

-- O desafio nunca e legivel pelo cliente: so a edge (service_role) o consome.
REVOKE ALL ON public.webauthn_challenges FROM anon, authenticated;

DROP POLICY IF EXISTS "Users can view their own passkeys" ON public.user_passkeys;
CREATE POLICY "Users can view their own passkeys"
  ON public.user_passkeys FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own passkeys" ON public.user_passkeys;
CREATE POLICY "Users can delete their own passkeys"
  ON public.user_passkeys FOR DELETE USING (auth.uid() = user_id);

-- Insert/UPDATE ficam s? com service_role (a edge): o cliente n?o pode se declarar
-- dono de uma chave p?blica sem passar pela verifica??o de assinatura.
REVOKE INSERT, UPDATE ON public.user_passkeys FROM anon, authenticated;
GRANT SELECT, DELETE ON public.user_passkeys TO authenticated;
GRANT ALL ON public.user_passkeys TO service_role;

-- Rollback:
--   DROP TABLE IF EXISTS public.webauthn_challenges;
--   DROP TABLE IF EXISTS public.user_passkeys;
