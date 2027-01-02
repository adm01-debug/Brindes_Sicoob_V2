-- DB-26 — Log de acesso a dados pessoais (LGPD art. 37).
--
-- Achado: nenhuma consulta a dado pessoal de cooperado deixava rastro. Numa
-- fiscalização da ANPD não havia como responder "quem consultou o CPF/contato
-- de quem". `audit_log` (20260916190000) registra alteração, não leitura, e é
-- escrito pelo cliente — não serve como prova de acesso.
--
-- A tabela `sensitive_access_logs` já existia (20260503210856) e estava órfã:
-- nenhuma policy de INSERT, nenhum REVOKE e nenhuma trigger. Resultado: qualquer
-- usuário logado podia inserir linha forjando autor, e nada era gravado de fato.
-- Esta migration reusa a tabela (sem duplicar), acrescenta o que faltava para
-- prestar contas (finalidade do acesso, e-mail e user-agent) e fecha a escrita
-- para que o autor venha SEMPRE de auth.uid() no servidor.

ALTER TABLE public.sensitive_access_logs
  ADD COLUMN IF NOT EXISTS user_email text,
  ADD COLUMN IF NOT EXISTS user_agent text,
  ADD COLUMN IF NOT EXISTS purpose text NOT NULL DEFAULT 'operacao';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'sensitive_access_logs_purpose_check'
  ) THEN
    ALTER TABLE public.sensitive_access_logs
      ADD CONSTRAINT sensitive_access_logs_purpose_check
      CHECK (purpose IN ('operacao', 'suporte', 'auditoria', 'exportacao'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_sensitive_access_logs_access_time
  ON public.sensitive_access_logs (access_time DESC);
CREATE INDEX IF NOT EXISTS idx_sensitive_access_logs_table_time
  ON public.sensitive_access_logs (table_name, access_time DESC);
CREATE INDEX IF NOT EXISTS idx_sensitive_access_logs_user_time
  ON public.sensitive_access_logs (user_id, access_time DESC);

-- Trilha de auditoria é append-only: nada de reescrever nem apagar o registro.
REVOKE ALL ON public.sensitive_access_logs FROM anon, authenticated;
GRANT SELECT ON public.sensitive_access_logs TO authenticated;
REVOKE UPDATE, DELETE, TRUNCATE ON public.sensitive_access_logs FROM anon, authenticated;

-- Sem policy de INSERT: o único caminho de escrita é a RPC SECURITY DEFINER
-- abaixo. Isso impede forjar autor ou apagar rastro.
DROP POLICY IF EXISTS sensitive_access_logs_leitura_auditor ON public.sensitive_access_logs;
CREATE POLICY sensitive_access_logs_leitura_auditor ON public.sensitive_access_logs
  FOR SELECT TO authenticated
  USING (
    has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'dev'::app_role)
  );

-- Consulta de dado pessoal por cooperado: quem pediu, o quê e para quê.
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

  IF _recurso IS NULL OR length(btrim(_recurso)) = 0 THEN
    RAISE EXCEPTION 'recurso obrigatorio' USING ERRCODE = '22023';
  END IF;

  SELECT u.email INTO v_email FROM auth.users u WHERE u.id = v_id;

  INSERT INTO public.sensitive_access_logs
    (user_id, user_email, table_name, record_id, columns_accessed, purpose, client_ip, user_agent)
  VALUES (
    v_id,
    v_email,
    left(btrim(_recurso), 120),
    CASE WHEN _registro_id ~* '^[0-9a-f-]{36}$' THEN _registro_id::uuid ELSE NULL END,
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

COMMENT ON TABLE public.sensitive_access_logs IS
  'DB-26: trilha de acesso a dado pessoal (LGPD art. 37). Append-only; escrita só pela RPC consultar_dado_pessoal.';
COMMENT ON COLUMN public.sensitive_access_logs.purpose IS
  'DB-26: finalidade declarada do acesso (LGPD art. 37, principio da finalidade).';
COMMENT ON FUNCTION public.consultar_dado_pessoal(text, text, text[], text) IS
  'DB-26: registra a consulta de dado pessoal; autor vem de auth.uid(), nunca do cliente.';

-- Relatório do encarregado: agregação por usuário/recurso no período.
CREATE OR REPLACE FUNCTION public.lgpd_resumo_acesso(
  _dias integer DEFAULT 30
)
RETURNS TABLE (user_email text, recurso text, acessos bigint, ultimo_acesso timestamptz)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  -- Relatorio do encarregado: so admin e dev. Sem esta guarda, qualquer pessoa
  -- logada via o acesso de todo mundo a dado pessoal (a funcao e SECURITY DEFINER
  -- e le o log inteiro, nao o que a policy da tabela deixaria ver).
  IF NOT (public.is_admin(auth.uid()) OR public.is_dev(auth.uid())) THEN
    RAISE EXCEPTION 'DB-26: resumo de acesso a dado pessoal e restrito a admin e dev'
      USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT
    COALESCE(a.user_email, 'desconhecido') AS user_email,
    a.table_name AS recurso,
    count(*) AS acessos,
    max(a.access_time) AS ultimo_acesso
  FROM public.sensitive_access_logs a
  WHERE a.access_time >= now() - make_interval(days => GREATEST(COALESCE(_dias, 30), 1))
  GROUP BY 1, 2
  ORDER BY 3 DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.lgpd_resumo_acesso(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lgpd_resumo_acesso(integer) TO authenticated;
