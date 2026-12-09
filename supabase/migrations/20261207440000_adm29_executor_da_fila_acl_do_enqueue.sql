-- Republicacao de 20261207350000_adm29_executor_da_fila_sem_wrapper_transacional.sql.
-- O DROP da assinatura antiga descarta a ACL e o default privileges do postgres em public concede EXECUTE a anon a funcao nova
-- (mesmo padrao que a DB-35 corrigiu). A guarda interna has_role barra anon, mas a ACL fica correta aqui.
-- apply_optimization_action e chamada pelo navegador (useOptimizationQueue.ts:73): a ACL agora e authenticated +
-- service_role, com guarda interna de admin (mesma regra do enqueue) e predicado de indice restrito a uma comparacao simples.
-- Migration mesclada e imutavel: a original sai da allowlist e esta versao entra no mesmo lugar.

-- ADM-29 (republicacao): o executor real da fila de otimizacoes.
--
-- A 20261207000000_executor_fila_otimizacoes.sql tem o mesmo DDL, mas abre e
-- fecha transacao propria (BEGIN + COMMIT), o que o aplicador atomico do repo
-- recusa por definicao (scripts/db/apply-sicoob-migrations.mjs:595). Migration
-- mesclada e imutavel, entao o conteudo e republicado aqui sem o wrapper.
--
-- Objetos: enqueue_optimization(5 args), apply_optimization_action, complete_optimization.
-- Consumidor: src/pages/admin/telemetry/useOptimizationQueue.ts:73.

-- ADM-29: executor real da fila de otimizacoes.
-- Antes, o painel marcava os itens como "ignorados" sem aplicar nada.
-- Agora cada item pode declarar uma acao (result->'action') que o executor
-- aplica e registra. Acoes fora da allowlist continuam manuais.


-- A versao anterior nao aceitava acao e criaria sobrecarga ambigua com a nova.
DROP FUNCTION IF EXISTS public.enqueue_optimization(text, text, text, int);

CREATE OR REPLACE FUNCTION public.enqueue_optimization(
  _title text,
  _description text DEFAULT NULL,
  _category text DEFAULT 'performance',
  _priority int DEFAULT 100,
  _action jsonb DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_id uuid;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  INSERT INTO public.optimization_queue (title, description, category, priority, created_by, result)
  VALUES (_title, _description, COALESCE(_category, 'performance'), COALESCE(_priority, 100), auth.uid(),
          CASE WHEN _action IS NULL THEN NULL ELSE jsonb_build_object('action', _action) END)
  RETURNING id INTO new_id;

  RETURN new_id;
END;
$$;

REVOKE ALL ON FUNCTION public.enqueue_optimization(text, text, text, int, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.enqueue_optimization(text, text, text, int, jsonb) TO authenticated, service_role;

-- Aplica uma acao de otimizacao e devolve o que aconteceu.
-- O painel admin a chama como authenticated; a guarda abaixo exige admin (ou service_role)
-- e o unico trecho livre da acao (`where` do indice) so aceita uma comparacao simples.
CREATE OR REPLACE FUNCTION public.apply_optimization_action(_action jsonb, _dry_run boolean DEFAULT false)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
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
$$;

REVOKE ALL ON FUNCTION public.apply_optimization_action(jsonb, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.apply_optimization_action(jsonb, boolean) TO authenticated, service_role;

