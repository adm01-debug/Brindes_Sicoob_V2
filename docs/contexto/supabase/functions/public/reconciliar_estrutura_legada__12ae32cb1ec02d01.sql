CREATE OR REPLACE FUNCTION public.reconciliar_estrutura_legada()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_tabelas jsonb;
  v_modelo jsonb;
  v_div jsonb;
  v_div_total integer;
BEGIN
  IF NOT public.is_supervisor_or_above((SELECT auth.uid())) THEN
    RAISE EXCEPTION 'acesso negado' USING ERRCODE = '42501';
  END IF;

  v_modelo := jsonb_build_object(
    'centrais', (SELECT count(*) FROM public.sicoob_centrais),
    'cooperativas', (SELECT count(*) FROM public.cooperativas),
    'postos', (SELECT count(*) FROM public.postos_atendimento)
  );

  -- Uma linha por tabela legada. Dependente = FK de entrada vinda de outra tabela
  -- (fora do trio legado) ou view que lê a tabela. Função e edge que citam o nome
  -- não aparecem aqui: o banco não rastreia isso.
  WITH legado(tabela, substituta) AS (
    VALUES ('singulares', 'cooperativas'),
           ('pa_singularidades', 'cooperativas'),
           ('pontos_atendimento', 'postos_atendimento')
  ),
  contagem AS (
    SELECT l.tabela,
           l.substituta,
           CASE l.tabela
             WHEN 'singulares' THEN (SELECT count(*) FROM public.singulares)
             WHEN 'pa_singularidades' THEN (SELECT count(*) FROM public.pa_singularidades)
             ELSE (SELECT count(*) FROM public.pontos_atendimento)
           END AS linhas,
           (SELECT count(*) FROM pg_constraint c
             WHERE c.contype = 'f'
               AND c.confrelid = ('public.' || l.tabela)::regclass
               AND c.conrelid NOT IN (
                 'public.singulares'::regclass,
                 'public.pa_singularidades'::regclass,
                 'public.pontos_atendimento'::regclass
               )) AS dependentes_fk,
           (SELECT count(DISTINCT r.ev_class) FROM pg_depend d
              JOIN pg_rewrite r ON r.oid = d.objid
             WHERE d.classid = 'pg_rewrite'::regclass
               AND d.refobjid = ('public.' || l.tabela)::regclass
               AND r.ev_class <> d.refobjid) AS dependentes_views
      FROM legado l
  )
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
           'tabela', tabela,
           'substituta', substituta,
           'linhas', linhas,
           'dependentes_fk', dependentes_fk,
           'dependentes_views', dependentes_views,
           'vazia_sem_dependentes', (linhas = 0 AND dependentes_fk = 0 AND dependentes_views = 0)
         ) ORDER BY tabela), '[]'::jsonb)
    INTO v_tabelas
    FROM contagem;

  -- Divergências: linha legada sem equivalente no modelo atual, comparando por código
  -- (sem caixa nem espaços nas pontas). Limite de 200 itens; o total real vem à parte.
  WITH sing AS (
    SELECT 'singulares'::text AS tabela, s.id, s.name AS nome, s.code AS codigo,
           CASE
             WHEN NULLIF(btrim(s.code), '') IS NULL THEN 'codigo_ausente'
             WHEN NOT EXISTS (SELECT 1 FROM public.cooperativas c WHERE lower(btrim(c.codigo)) = lower(btrim(s.code))) THEN 'sem_equivalente'
             WHEN EXISTS (SELECT 1 FROM public.cooperativas c WHERE lower(btrim(c.codigo)) = lower(btrim(s.code)) AND lower(btrim(c.nome)) <> lower(btrim(s.name))) THEN 'nome_diferente'
           END AS situacao
      FROM public.singulares s
  ),
  pa_sing AS (
    SELECT 'pa_singularidades'::text AS tabela, s.id, s.name AS nome, s.code AS codigo,
           CASE
             WHEN NULLIF(btrim(s.code), '') IS NULL THEN 'codigo_ausente'
             WHEN NOT EXISTS (SELECT 1 FROM public.cooperativas c WHERE lower(btrim(c.codigo)) = lower(btrim(s.code))) THEN 'sem_equivalente'
             WHEN EXISTS (SELECT 1 FROM public.cooperativas c WHERE lower(btrim(c.codigo)) = lower(btrim(s.code)) AND lower(btrim(c.nome)) <> lower(btrim(s.name))) THEN 'nome_diferente'
             WHEN s.central_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.cooperativas c WHERE lower(btrim(c.codigo)) = lower(btrim(s.code)) AND c.central_id IS DISTINCT FROM s.central_id) THEN 'central_diferente'
           END AS situacao
      FROM public.pa_singularidades s
  ),
  pontos AS (
    SELECT 'pontos_atendimento'::text AS tabela, p.id, p.name AS nome, p.code AS codigo,
           CASE
             WHEN NULLIF(btrim(p.code), '') IS NULL THEN 'codigo_ausente'
             WHEN NOT EXISTS (
               SELECT 1 FROM public.cooperativas c
                WHERE lower(btrim(c.codigo)) = lower(btrim(s.code))
             ) THEN 'singular_sem_equivalente'
             WHEN NOT EXISTS (
               SELECT 1 FROM public.postos_atendimento pa
                 JOIN public.cooperativas c ON c.id = pa.cooperativa_id
                WHERE lower(btrim(c.codigo)) = lower(btrim(s.code))
                  AND lower(btrim(pa.codigo)) = lower(btrim(p.code))
             ) THEN 'sem_equivalente'
             WHEN EXISTS (
               SELECT 1 FROM public.postos_atendimento pa
                 JOIN public.cooperativas c ON c.id = pa.cooperativa_id
                WHERE lower(btrim(c.codigo)) = lower(btrim(s.code))
                  AND lower(btrim(pa.codigo)) = lower(btrim(p.code))
                  AND lower(btrim(pa.nome)) <> lower(btrim(p.name))
             ) THEN 'nome_diferente'
           END AS situacao
      FROM public.pontos_atendimento p
      LEFT JOIN public.pa_singularidades s ON s.id = p.singular_id
  ),
  todas AS (
    SELECT * FROM sing WHERE situacao IS NOT NULL
    UNION ALL
    SELECT * FROM pa_sing WHERE situacao IS NOT NULL
    UNION ALL
    SELECT * FROM pontos WHERE situacao IS NOT NULL
  ),
  limitadas AS (
    SELECT * FROM todas ORDER BY tabela, codigo NULLS FIRST, id LIMIT 200
  )
  SELECT (SELECT count(*) FROM todas)::integer,
         COALESCE((SELECT jsonb_agg(jsonb_build_object(
                     'tabela', tabela,
                     'id', id,
                     'nome', nome,
                     'codigo', codigo,
                     'situacao', situacao
                   ) ORDER BY tabela, codigo NULLS FIRST, id) FROM limitadas), '[]'::jsonb)
    INTO v_div_total, v_div;

  RETURN jsonb_build_object(
    'gerado_em', now(),
    'modelo_atual', v_modelo,
    'tabelas', v_tabelas,
    'divergencias_total', v_div_total,
    'divergencias', v_div
  );
END;
$function$
