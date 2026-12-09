-- DB-20: generate_sicoob_performance_report era stub (gravava {"info": "Relatorio gerado via
-- auditoria de sistema"} com total_time_ms = 0). Verificado em producao: a tabela
-- sicoob_performance_reports tinha 0 linhas, ou seja, o "relatorio de desempenho" nunca mediu nada.
-- EXPLAIN (FORMAT JSON) via EXECUTE foi testado no banco e funciona sem superuser: o que nao pode
-- e rodar EXPLAIN ANALYZE em SQL dinamico com parametros, entao a medicao e de plano (sem executar
-- a query), com buffers quando disponiveis.

CREATE OR REPLACE FUNCTION public.generate_sicoob_performance_report(
  _role_name TEXT DEFAULT 'anon',
  _table_name TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $$
DECLARE
  v_report_id UUID;
  v_table TEXT;
  v_plan JSONB;
  v_top JSONB;
  v_role TEXT;
  v_count INTEGER := 0;
BEGIN
  -- SECURITY DEFINER + EXPLAIN: só admin/dev, ou service_role (jobs internos).
  IF auth.uid() IS NOT NULL
     AND NOT public.has_role(auth.uid(), 'admin')
     AND NOT public.has_role(auth.uid(), 'dev') THEN
    RAISE EXCEPTION 'Somente admin ou dev pode gerar relatório de performance'
      USING ERRCODE = '42501';
  END IF;

  v_role := coalesce(nullif(btrim(_role_name), ''), 'anon');

  -- Tabela alvo: a informada ou a maior tabela de negocio com dados (fallback deterministico).
  IF _table_name IS NOT NULL AND btrim(_table_name) <> '' THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_catalog.pg_class c
      JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relname = btrim(_table_name) AND c.relkind = 'r'
    ) THEN
      RAISE EXCEPTION 'Tabela pública inexistente: %', _table_name
        USING ERRCODE = '42P01';
    END IF;
    v_table := btrim(_table_name);
  ELSE
    SELECT c.relname INTO v_table
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_catalog.pg_stat_user_tables s ON s.relid = c.oid
    WHERE n.nspname = 'public' AND c.relkind = 'r'
    ORDER BY s.n_live_tup DESC, c.relname
    LIMIT 1;
    IF v_table IS NULL THEN
      RAISE EXCEPTION 'Nenhuma tabela pública encontrada para medir'
        USING ERRCODE = '42P01';
    END IF;
  END IF;

  -- Mede o plano real (sem ANALYZE: nao executa a query, so o planejador).
  EXECUTE format('EXPLAIN (FORMAT JSON, BUFFERS true) SELECT * FROM public.%I', v_table)
    INTO v_plan;

  -- INTO com EXPLAIN devolve array de uma linha cujo item é { Plan, Planning } (verificado no banco).
  v_top := v_plan -> 0 -> 'Plan';

  INSERT INTO public.sicoob_performance_reports (
    role_tested, table_name, execution_plan, total_time_ms, buffers_read, buffers_hit
  ) VALUES (
    v_role,
    v_table,
    v_plan,
    -- Planejamento lido em buffers do catalogo: a tabela nao tem coluna de "Planning Time",
    -- entao total_time_ms fica NULL (medir tempo sem ANALYZE seria inventar numero).
    NULL,
    (v_top ->> 'Shared Read Blocks')::integer,
    (v_top ->> 'Shared Hit Blocks')::integer
  )
  RETURNING id INTO v_report_id;

  RETURN v_report_id;
END;
$$;

-- A tabela é lida pela tela (SELECT já liberado a admin/dev), então authenticated precisa
-- EXECUTE; a checagem de papel acima é o que impede uso indevido. anon continua sem acesso.
REVOKE ALL ON FUNCTION public.generate_sicoob_performance_report(TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.generate_sicoob_performance_report(TEXT, TEXT) TO authenticated, service_role;

-- Assercao: a funcao nao pode voltar a ser stub (sem EXPLAIN real).
DO $assert$
DECLARE v_src TEXT;
BEGIN
  SELECT pg_get_functiondef('public.generate_sicoob_performance_report(text,text)'::regprocedure) INTO v_src;
  IF position('EXPLAIN' in upper(v_src)) = 0 THEN
    RAISE EXCEPTION 'DB-20: funcao voltou a ser stub sem EXPLAIN real';
  END IF;
  IF position('auditoria de sistema' in v_src) > 0 THEN
    RAISE EXCEPTION 'DB-20: funcao ainda contem o texto de stub';
  END IF;
END;
$assert$;

-- Down (manual): recriar a versao de 20261008010000_fix_plpgsql_lint_failures.sql (stub).
