CREATE OR REPLACE FUNCTION public.central_visao_consolidada(_dias integer DEFAULT 90)
 RETURNS TABLE(central_id uuid, central_name text, singular_id uuid, singular_name text, orcamentos bigint, orcamentos_aprovados bigint, valor_aprovado numeric, pedidos bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  WITH escopo AS (
    -- `cooperativas` e a Singular (mesma leitura da view v_sicoob_hierarchy,
    -- que a producao ja usa): a linha da cooperativa carrega o nome da Singular
    -- e o `central_id` que a liga a Central. Nao existe `cooperativas.singular_id`
    -- no banco real, e as agencias dela sao as linhas de `postos_atendimento`.
    SELECT s.id AS singular_id, s.nome AS singular_name, s.central_id
      FROM public.cooperativas s
     WHERE s.central_id IS NOT NULL
       AND (
         s.central_id = public.get_user_central_id()
         OR has_role(auth.uid(), 'admin'::app_role)
         OR has_role(auth.uid(), 'dev'::app_role)
       )
  ),
  q AS (
    SELECT e.singular_id,
           count(*) FILTER (WHERE o.created_at >= now() - make_interval(days => GREATEST(COALESCE(_dias, 90), 1))) AS orcamentos,
           count(*) FILTER (
             WHERE o.created_at >= now() - make_interval(days => GREATEST(COALESCE(_dias, 90), 1))
               AND o.status::text = 'approved'
           ) AS aprovados,
           COALESCE(sum(o.total) FILTER (
             WHERE o.created_at >= now() - make_interval(days => GREATEST(COALESCE(_dias, 90), 1))
               AND o.status::text = 'approved'
           ), 0) AS valor
      FROM public.quotes o
      JOIN public.postos_atendimento o_pa ON o_pa.id = o.pa_id
      JOIN escopo e ON e.singular_id = o_pa.cooperativa_id
     WHERE o.deleted_at IS NULL
     GROUP BY e.singular_id
  ),
  p AS (
    SELECT e.singular_id, count(*) AS pedidos
      FROM public.sicoob_orders o
      JOIN escopo e ON e.singular_id = o.cooperative_id
     WHERE o.created_at >= now() - make_interval(days => GREATEST(COALESCE(_dias, 90), 1))
     GROUP BY e.singular_id
  )
  SELECT c.id, c.name, e.singular_id, e.singular_name,
         COALESCE(q.orcamentos, 0),
         COALESCE(q.aprovados, 0),
         COALESCE(q.valor, 0),
         COALESCE(p.pedidos, 0)
    FROM escopo e
    JOIN public.sicoob_centrais c ON c.id = e.central_id
    LEFT JOIN q ON q.singular_id = e.singular_id
    LEFT JOIN p ON p.singular_id = e.singular_id
   ORDER BY c.name, e.singular_name;
$function$
