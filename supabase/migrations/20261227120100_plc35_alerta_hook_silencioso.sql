-- PLC-35 (fechamento): `check_rls_denials()` estava agendado a cada 15 min e
-- nunca disparava, porque ninguem alimentava `rls_denial_log`: so quatro telas
-- chamavam `logRlsDenial` (useOrders, useDiscountApproval), e o painel
-- `/admin/seguranca` mostrava "nenhuma negacao" como se o RLS estivesse limpo.
-- Hook novo ou edge que esqueca o `logRlsDenial` nega em silencio.
--
-- Esta regra cobre o que a RPC nao cobre: `PostgREST` responde 401/403
-- (`permission denied for table` / `new row violates row-level security`),
-- o usuario ve erro na tela e nada vira alerta.

CREATE OR REPLACE FUNCTION public.check_query_denials()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_fonte text;
  v_regra text;
  v_codigo text;
  v_total bigint;
  v_abertos jsonb := '[]'::jsonb;
  v_janela interval := interval '15 minutes';
  v_minimo bigint := 10;
BEGIN
  -- `pg_stat_statements` e instalado pelo Supabase no schema `extensions`
  -- (o plpgsql nao aceita referencia estatica a view que pode nao existir no
  -- banco): a consulta e dinamica depois da checagem, e quando a extensao
  -- esta ausente a funcao devolve `indisponivel` em vez de erro 42P01.
  SELECT format('%I.%I', n.nspname, c.relname) INTO v_fonte
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE c.relkind IN ('v', 'm')
     AND c.relname = 'pg_stat_statements'
     AND n.nspname IN ('extensions', 'public', 'pg_catalog')
   ORDER BY CASE n.nspname WHEN 'extensions' THEN 1 WHEN 'public' THEN 2 ELSE 3 END
   LIMIT 1;
  IF v_fonte IS NULL THEN
    RETURN jsonb_build_object('status', 'indisponivel', 'motivo', 'pg_stat_statements ausente');
  END IF;

  -- `query` traz o trecho `failed to <verbo> <schema>.<tabela>` que o
  -- PostgREST grava no ERROR. O verbo identifica a policy que negou sem precisar
  -- de access log, e o resto de mensagem varia (coluna, expressao), por isso
  -- agrupamos so pela regra.
  FOR v_regra, v_codigo, v_total IN EXECUTE format($q$
    SELECT (regexp_match(s.query, 'failed to (select|insert|update|delete) ([a-z_]+[.][a-z0-9_]+)'))[1]
             || ' ' || (regexp_match(s.query, 'failed to (select|insert|update|delete) ([a-z_]+[.][a-z0-9_]+)'))[2],
           COALESCE(s.query ILIKE '%%row-level security%%', false)::text,
           sum(s.calls)::bigint
      FROM %s s
     WHERE s.query ~ 'failed to (select|insert|update|delete) [a-z_]+[.][a-z0-9_]+'
       AND (s.query ILIKE '%%row-level security%%'
            OR s.query ILIKE '%%permission denied for table%%')
       AND s.stats_since > now() - interval '15 minutes'
     GROUP BY 1, 2
    HAVING sum(s.calls) >= %s
  $q$, v_fonte, v_minimo)
  LOOP
    v_abertos := v_abertos || jsonb_build_object('regra', v_regra, 'negadas', v_total);

    IF EXISTS (
      SELECT 1 FROM public.workspace_notifications n
       WHERE n.metadata ->> 'incident_key' = 'query_denied:' || v_regra
         AND n.created_at > now() - v_janela
    ) THEN
      CONTINUE;
    END IF;

    INSERT INTO public.workspace_notifications (user_id, title, message, type, category, action_url, metadata)
    SELECT ur.user_id,
           'Consulta negada em volume',
           format('%s foi recusada %s vez(es) nos ultimos 15 minutos (%s). A tela mostra erro e o log do navegador nao chega aqui: provavel hook apontando para tabela fora do escopo ou policy quebrada.',
                  v_regra, v_total,
                  CASE WHEN v_codigo = 'true' THEN 'row-level security' ELSE 'permissao de tabela' END),
           'error',
           'security',
           '/admin/seguranca',
           jsonb_build_object(
             'incident_key', 'query_denied:' || v_regra,
             'regra', v_regra,
             'negadas', v_total,
             'origem', 'pg_stat_statements'
           )
      FROM public.user_roles ur
     WHERE ur.role::text = 'admin';
  END LOOP;

  RETURN jsonb_build_object('janela', v_janela, 'regras_negadas', v_abertos);
END;
$function$;

COMMENT ON FUNCTION public.check_query_denials() IS
'PLC-35: alerta admin quando o PostgREST recusa a mesma tabela 10+ vezes em 15 min por RLS/permissao e a RPC log_rls_denial nao registrou nada.';

-- PUBLIC sozinho nao basta: o Supabase da EXECUTE a anon e authenticated por padrao.
REVOKE ALL ON FUNCTION public.check_query_denials() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_query_denials() TO service_role;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule('sicoob-query-denial-health')
      WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'sicoob-query-denial-health');
    PERFORM cron.schedule(
      'sicoob-query-denial-health',
      '*/15 * * * *',
      $cron$SELECT public.check_query_denials();$cron$
    );
  ELSE
    RAISE WARNING 'pg_cron ausente: alerta de consulta negada nao agendado.';
  END IF;
END $$;
