CREATE OR REPLACE FUNCTION public.generate_sicoob_performance_report(_role_name text DEFAULT 'anon'::text, _table_name text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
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
$function$
