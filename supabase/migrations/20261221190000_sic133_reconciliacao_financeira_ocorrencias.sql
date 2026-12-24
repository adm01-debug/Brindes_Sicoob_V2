-- SIC-133: reconciliacao financeira das ocorrencias.
--
-- A baixa por item (PLB-27) ja guarda valor_afetado por solucao, mas nada no
-- sistema consolidava isso: o gestor so via o valor dentro da aba do pedido.
-- Resultado pratico: credito e reembolso concedidos ao cooperado nao chegavam
-- ao financeiro, e a avaria ficava sem contrapartida contabil.
--
-- `total_amount` do pedido NAO pode ser reescrito (validate_sicoob_order_budget
-- proibe alterar valor depois da confirmacao). Logo, a reconciliacao e leitura
-- derivada, nunca alteracao do pedido.

CREATE OR REPLACE FUNCTION public.sicoob_incident_reconciliation(
  p_from timestamptz DEFAULT NULL,
  p_to timestamptz DEFAULT NULL
)
RETURNS TABLE (
  order_id uuid,
  solucao text,
  valor_afetado numeric,
  quantidade integer,
  ativo boolean,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    o.order_id,
    o.solucao,
    o.valor_afetado,
    o.quantidade,
    o.ativo,
    o.created_at
  FROM public.sicoob_order_item_incident_outcomes o
  WHERE (p_from IS NULL OR o.created_at >= p_from)
    AND (p_to IS NULL OR o.created_at <= p_to)
  ORDER BY o.created_at DESC;
$$;

COMMENT ON FUNCTION public.sicoob_incident_reconciliation(timestamptz, timestamptz) IS
  'SIC-133: linhas de baixa por item para reconciliacao. SECURITY INVOKER de proposito: a RLS da tabela (sicoob_current_actor_can_read_order) continua filtrando o que cada usuario pode ver. Contas revogadas vem com ativo = false e sao descartadas pelo consumidor.';

REVOKE ALL ON FUNCTION public.sicoob_incident_reconciliation(timestamptz, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sicoob_incident_reconciliation(timestamptz, timestamptz) TO authenticated, service_role;
