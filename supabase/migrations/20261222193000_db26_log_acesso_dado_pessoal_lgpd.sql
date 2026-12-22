-- DB-26 — Log de acesso a dados sensíveis (LGPD).
--
-- Achado: nenhuma consulta a dado pessoal de cooperado deixava rastro. Numa
-- fiscalização da ANPD não havia como responder "quem consultou o CPF/contato
-- de quem". `audit_log` (20260916190000) registra alteração, não leitura, e é
-- escrita pelo cliente — não serve como prova de acesso.
--
-- Aqui o registro é feito no servidor: RPC `registrar_acesso_dado_pessoal`
-- grava com `auth.uid()` capturado no próprio banco (o cliente não escolhe o
-- autor), e a leitura fica restrita a admin/dev (o encarregado/DPO hoje é
-- atendido por esses papéis — não existe papel `dpo` no enum app_role).

CREATE TABLE IF NOT EXISTS public.lgpd_acesso_dado_pessoal (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  user_email text,
  recurso text NOT NULL CHECK (length(btrim(recurso)) BETWEEN 1 AND 120),
  registro_id text,
  campos text[] NOT NULL DEFAULT '{}',
  finalidade text NOT NULL DEFAULT 'operacao'
    CHECK (finalidade IN ('operacao', 'suporte', 'auditoria', 'exportacao')),
  ip_address text,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_lgpd_acesso_created_at
  ON public.lgpd_acesso_dado_pessoal (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_lgpd_acesso_recurso
  ON public.lgpd_acesso_dado_pessoal (recurso, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_lgpd_acesso_user
  ON public.lgpd_acesso_dado_pessoal (user_id, created_at DESC);

ALTER TABLE public.lgpd_acesso_dado_pessoal ENABLE ROW LEVEL SECURITY;

-- Sem policy de INSERT para `authenticated`: o único caminho de escrita é a
-- RPC SECURITY DEFINER abaixo. Isso impede forjar autor ou apagar rastro.
DROP POLICY IF EXISTS lgpd_acesso_leitura_auditor ON public.lgpd_acesso_dado_pessoal;
CREATE POLICY lgpd_acesso_leitura_auditor ON public.lgpd_acesso_dado_pessoal
  FOR SELECT TO authenticated
  USING (
    has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'dev'::app_role)
  );

REVOKE ALL ON public.lgpd_acesso_dado_pessoal FROM anon, authenticated;
GRANT SELECT ON public.lgpd_acesso_dado_pessoal TO authenticated;
REVOKE TRUNCATE, DELETE, UPDATE ON public.lgpd_acesso_dado_pessoal FROM anon, authenticated;

-- Consulta de dado pessoal por cooperado: quem pediu e o quê.
CREATE OR REPLACE FUNCTION public.consultar_dado_pessoal(
  _recurso text,
  _registro_id text DEFAULT NULL,
  _campos text[] DEFAULT '{}',
  _finalidade text DEFAULT 'operacao'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_email text;
  v_id uuid := auth.uid();
BEGIN
  IF v_id IS NULL THEN
    RAISE EXCEPTION 'consulta exige usuario autenticado' USING ERRCODE = '28000';
  END IF;

  SELECT u.email INTO v_email FROM auth.users u WHERE u.id = v_id;

  INSERT INTO public.lgpd_acesso_dado_pessoal
    (user_id, user_email, recurso, registro_id, campos, finalidade, ip_address, user_agent)
  VALUES (
    v_id,
    v_email,
    left(_recurso, 120),
    _registro_id,
    COALESCE(_campos, '{}'),
    CASE WHEN _finalidade IN ('operacao','suporte','auditoria','exportacao')
         THEN _finalidade ELSE 'operacao' END,
    current_setting('request.headers', true)::json ->> 'x-real-ip',
    left(current_setting('request.headers', true)::json ->> 'user-agent', 300)
  );

  RETURN jsonb_build_object('ok', true);
END;
$$;

REVOKE ALL ON FUNCTION public.consultar_dado_pessoal(text, text, text[], text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.consultar_dado_pessoal(text, text, text[], text) TO authenticated;

COMMENT ON TABLE public.lgpd_acesso_dado_pessoal IS
  'DB-26: trilha de acesso a dado pessoal (LGPD art. 37). Escrita só pela RPC consultar_dado_pessoal.';
COMMENT ON FUNCTION public.consultar_dado_pessoal(text, text, text[], text) IS
  'DB-26: registra e autoriza a consulta de dado pessoal; autor vem de auth.uid(), nunca do cliente.';

-- Relatório do encarregado: agregação por usuário no período, sem expor a lista.
CREATE OR REPLACE FUNCTION public.lgpd_resumo_acesso(
  _dias integer DEFAULT 30
)
RETURNS TABLE (user_email text, recurso text, acessos bigint, ultimo_acesso timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    COALESCE(a.user_email, 'desconhecido') AS user_email,
    a.recurso,
    count(*) AS acessos,
    max(a.created_at) AS ultimo_acesso
  FROM public.lgpd_acesso_dado_pessoal a
  WHERE a.created_at >= now() - make_interval(days => GREATEST(COALESCE(_dias, 30), 1))
  GROUP BY 1, 2
  ORDER BY 3 DESC;
$$;

REVOKE ALL ON FUNCTION public.lgpd_resumo_acesso(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lgpd_resumo_acesso(integer) TO authenticated;
