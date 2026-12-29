-- SIC-002 (correção): a visão consolidada da Central não retornava nenhuma linha.
--
-- Causa: `central_visao_consolidada` filtrava `cooperativas.singular_id`
-- (`s.singular_id IS NULL OR s.singular_id = s.id`) e fazia o join por
-- `COALESCE(o_coop.singular_id, o_coop.id)`. Em produção `cooperativas` NÃO tem
-- auto-referência: a própria linha da Singular é a Singular (`id`) e ela aponta
-- para a Central em `central_id` (ver `v_sicoob_hierarchy`, 20260517131757).
-- Como `singular_id` só é preenchido nas agências, o filtro descartava a
-- própria Singular e o dashboard da Central renderizava vazio.
--
-- Esta migration recria as duas funções afetadas usando `cooperativas.id` como
-- identidade da Singular. O arquivo `20261222210000_sic002_papel_central.sql`
-- permanece imutável (já mesclado); a correção chega como migration nova.

CREATE OR REPLACE FUNCTION public.central_visao_consolidada(
  _dias integer DEFAULT 90
)
RETURNS TABLE (
  central_id uuid,
  central_name text,
  singular_id uuid,
  singular_name text,
  orcamentos bigint,
  orcamentos_aprovados bigint,
  valor_aprovado numeric,
  pedidos bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  WITH escopo AS (
    -- `cooperativas` É a Singular: não existe auto-referência, a linha aponta
    -- para a Central em `central_id` (ver v_sicoob_hierarchy em 20260517131757).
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
      JOIN public.cooperativas o_coop ON o_coop.id = o_pa.cooperativa_id
      JOIN escopo e ON e.singular_id = o_coop.id
     WHERE o.deleted_at IS NULL
     GROUP BY e.singular_id
  ),
  p AS (
    SELECT e.singular_id, count(*) AS pedidos
      FROM public.sicoob_orders o
      JOIN public.cooperativas o_coop ON o_coop.id = o.cooperative_id
      JOIN escopo e ON e.singular_id = o_coop.id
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
$$;

REVOKE ALL ON FUNCTION public.central_visao_consolidada(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.central_visao_consolidada(integer) TO authenticated;

COMMENT ON FUNCTION public.central_visao_consolidada(integer) IS
  'SIC-002: consolidado por Singular da Central do usuario logado; admin/dev veem todas.';