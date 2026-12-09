CREATE OR REPLACE FUNCTION public.apply_optimization_action(_action jsonb, _dry_run boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  kind text := _action->>'kind';
  target text := _action->>'name';
  tbl text;
  cols text;
  predicate text;
  unique_flag text;
  exists_now boolean := false;
BEGIN
  IF NOT (public.has_role(auth.uid(), 'admin') OR COALESCE(auth.role(), '') = 'service_role') THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  IF kind IS NULL OR target IS NULL THEN
    RETURN jsonb_build_object('applied', false, 'skipped_reason', 'acao incompleta (kind/name)');
  END IF;

  -- Guarda de identificador: nada de nome arbitrario interpolado em SQL.
  IF target !~ '^[a-z_][a-z0-9_]*(\.[a-z_][a-z0-9_]*)?$' THEN
    RETURN jsonb_build_object('applied', false, 'skipped_reason', 'nome invalido: ' || target);
  END IF;

  IF kind = 'refresh_materialized_view' THEN
    SELECT EXISTS (
      SELECT 1
        FROM pg_matviews
       WHERE matviewname = split_part(target, '.', 2)
          OR matviewname = target
    ) INTO exists_now;

    IF NOT exists_now THEN
      RETURN jsonb_build_object('applied', false, 'skipped_reason', 'matview inexistente: ' || target);
    END IF;

    IF _dry_run THEN
      RETURN jsonb_build_object('dry_run', true, 'would', 'refresh', 'target', target);
    END IF;

    EXECUTE format('REFRESH MATERIALIZED VIEW %s', target);
    RETURN jsonb_build_object('applied', true, 'kind', kind, 'target', target, 'verified_at', now());

  ELSIF kind = 'analyze_table' THEN
    SELECT to_regclass(target) IS NOT NULL INTO exists_now;

    IF NOT exists_now THEN
      RETURN jsonb_build_object('applied', false, 'skipped_reason', 'tabela inexistente: ' || target);
    END IF;

    IF _dry_run THEN
      RETURN jsonb_build_object('dry_run', true, 'would', 'analyze', 'target', target);
    END IF;

    EXECUTE format('ANALYZE %s', target);
    RETURN jsonb_build_object('applied', true, 'kind', kind, 'target', target, 'verified_at', now());

  ELSIF kind = 'create_index' THEN
    tbl := _action->>'table';
    predicate := _action->>'where';
    unique_flag := CASE WHEN COALESCE((_action->>'unique')::boolean, false) THEN 'UNIQUE ' ELSE '' END;
    cols := (
      SELECT string_agg(quote_ident(c), ', ')
        FROM jsonb_array_elements_text(COALESCE(_action->'columns', '[]'::jsonb)) AS c
    );

    IF tbl IS NULL OR COALESCE(cols, '') = '' THEN
      RETURN jsonb_build_object('applied', false, 'skipped_reason', 'create_index sem table/columns');
    END IF;
    IF tbl !~ '^[a-z_][a-z0-9_]*(\.[a-z_][a-z0-9_]*)?$' THEN
      RETURN jsonb_build_object('applied', false, 'skipped_reason', 'tabela invalida: ' || tbl);
    END IF;
    -- Predicado: so `coluna IS [NOT] NULL` ou `coluna <op> numero|'texto'`; nada de SQL livre.
    IF COALESCE(predicate, '') <> ''
       AND predicate !~* '^[a-z_][a-z0-9_]* +(is +(not +)?null|(=|<>|!=|<|<=|>|>=) *([0-9]+(\.[0-9]+)?|''[a-z0-9_ -]*''))$' THEN
      RETURN jsonb_build_object('applied', false, 'skipped_reason', 'predicado nao permitido (use coluna IS [NOT] NULL ou comparacao simples)');
    END IF;

    SELECT to_regclass(target) IS NOT NULL INTO exists_now;
    IF exists_now THEN
      RETURN jsonb_build_object('applied', false, 'skipped_reason', 'indice ja existe: ' || target);
    END IF;

    IF _dry_run THEN
      RETURN jsonb_build_object('dry_run', true, 'would', 'create_index', 'target', target,
                                'table', tbl, 'columns', cols);
    END IF;

    EXECUTE format('CREATE %sINDEX IF NOT EXISTS %I ON %s (%s)%s',
                   unique_flag, target, tbl, cols,
                   CASE WHEN COALESCE(predicate, '') = '' THEN '' ELSE ' WHERE ' || predicate END);
    RETURN jsonb_build_object('applied', true, 'kind', kind, 'target', target, 'table', tbl,
                              'verified_at', now());
  END IF;

  RETURN jsonb_build_object('applied', false, 'skipped_reason',
                            'acao sem executor automatico (manual): ' || COALESCE(kind, 'n/d'));
END;
$function$
