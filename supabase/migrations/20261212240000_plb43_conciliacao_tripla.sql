-- PLB-43: conciliacao tripla de proposta, entrega e documento financeiro.
--
-- `sicoob_budget_audit` compara o consumo registrado na verba com a soma dos
-- pedidos confirmados do mes. Isso detecta divergencia de valor, mas nao diz se
-- o pedido foi faturado, pago ou recebido. Encerrar a competencia com essas
-- lacunas presume quitacao e esconde prejuizo.
--
-- Este arquivo acrescenta:
--   * `sicoob_order_settlement_audit`: por pedido, valor faturado, valor pago,
--     recebimento fisico e as tres condicoes de quitacao (documento, pagamento
--     e recebimento). Recebimento parcial nunca presume quitacao;
--   * `sicoob_budget_close_blockers`: lista o que impede fechar a competencia;
--   * bloqueio do fechamento em `pa_budget_close_competence`, com sobreposicao
--     auditada (`p_ignorar_divergencias`).

CREATE OR REPLACE VIEW public.sicoob_order_settlement_audit
WITH (security_invoker = on) AS
WITH faturamento AS (
    SELECT i.order_id,
           SUM(COALESCE(i.amount, 0)) AS valor_faturado
      FROM public.sicoob_order_invoices i
     GROUP BY i.order_id
),
pagamento AS (
    SELECT p.order_id,
           SUM(CASE WHEN p.status = 'paid' THEN p.amount ELSE 0 END) AS valor_pago,
           SUM(CASE WHEN p.status IN ('pending', 'overdue') THEN p.amount ELSE 0 END) AS valor_pendente
      FROM public.sicoob_order_payments p
     GROUP BY p.order_id
),
recebimento AS (
    SELECT oi.order_id,
           SUM(a.quantity) AS quantidade_alocada,
           SUM(a.received_quantity) AS quantidade_recebida,
           SUM(a.damaged_quantity) AS quantidade_avariada,
           SUM(a.missing_quantity) AS quantidade_faltante
      FROM public.sicoob_delivery_allocations a
      JOIN public.sicoob_order_items oi ON oi.id = a.order_item_id
     GROUP BY oi.order_id
),
base AS (
    SELECT so.id AS order_id,
           so.order_number,
           so.pa_id,
           so.status,
           COALESCE(so.total_amount, 0) AS total_amount,
           EXTRACT(YEAR FROM so.created_at)::int AS ano,
           EXTRACT(MONTH FROM so.created_at)::int AS mes,
           COALESCE(f.valor_faturado, 0) AS valor_faturado,
           COALESCE(p.valor_pago, 0) AS valor_pago,
           COALESCE(p.valor_pendente, 0) AS valor_pendente,
           COALESCE(r.quantidade_alocada, 0) AS quantidade_alocada,
           COALESCE(r.quantidade_recebida, 0) AS quantidade_recebida,
           COALESCE(r.quantidade_avariada, 0) AS quantidade_avariada,
           COALESCE(r.quantidade_faltante, 0) AS quantidade_faltante
      FROM public.sicoob_orders so
      LEFT JOIN faturamento f ON f.order_id = so.id
      LEFT JOIN pagamento p ON p.order_id = so.id
      LEFT JOIN recebimento r ON r.order_id = so.id
)
SELECT b.order_id,
       b.order_number,
       b.pa_id,
       b.status,
       b.total_amount,
       b.ano,
       b.mes,
       b.valor_faturado,
       b.valor_pago,
       b.valor_pendente,
       b.quantidade_alocada,
       b.quantidade_recebida,
       b.quantidade_avariada,
       b.quantidade_faltante,
       CASE
           WHEN b.quantidade_alocada = 0 THEN 'sem_alocacao'
           WHEN b.quantidade_recebida = 0 THEN 'pendente'
           WHEN b.quantidade_recebida + b.quantidade_avariada + b.quantidade_faltante >= b.quantidade_alocada THEN 'completo'
           ELSE 'parcial'
       END AS estado_recebimento,
       ABS(b.valor_faturado - b.total_amount) <= 0.005 AS documento_ok,
       ABS(b.valor_pago - b.total_amount) <= 0.005 AS pagamento_ok,
       CASE
           WHEN b.quantidade_alocada = 0 THEN false
           WHEN b.quantidade_recebida + b.quantidade_avariada + b.quantidade_faltante >= b.quantidade_alocada THEN true
           ELSE false
       END AS recebimento_ok,
       (ABS(b.valor_faturado - b.total_amount) <= 0.005
        AND ABS(b.valor_pago - b.total_amount) <= 0.005
        AND b.quantidade_alocada > 0
        AND b.quantidade_recebida + b.quantidade_avariada + b.quantidade_faltante >= b.quantidade_alocada) AS quitado
  FROM base b;

COMMENT ON VIEW public.sicoob_order_settlement_audit IS
    'PLB-43 - conciliacao tripla por pedido: valor faturado, valor pago e recebimento fisico. `quitado` so e verdadeiro com documento, pagamento e recebimento completos.';

CREATE OR REPLACE FUNCTION public.sicoob_budget_close_blockers(
    p_pa_id uuid,
    p_ano int,
    p_mes int
)
RETURNS TABLE (motivo text, pedidos int, valor numeric)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NOT public.user_can_access_pa(p_pa_id) THEN
        RAISE EXCEPTION 'Sem permissao para conferir os bloqueios da verba do PA %.', p_pa_id;
    END IF;

    RETURN QUERY
    SELECT 'verba_divergente'::text, 1, ABS(a.discrepancia)
      FROM public.sicoob_budget_audit a
     WHERE a.pa_id = p_pa_id
       AND a.ano = p_ano
       AND a.mes = p_mes
       AND ABS(COALESCE(a.discrepancia, 0)) > 0.005
    UNION ALL
    SELECT 'pedido_entregue_sem_documento_fiscal', COUNT(*)::int, COALESCE(SUM(s.total_amount), 0)
      FROM public.sicoob_order_settlement_audit s
     WHERE s.pa_id = p_pa_id AND s.ano = p_ano AND s.mes = p_mes
       AND s.status IN ('delivered', 'completed')
       AND NOT s.documento_ok
    HAVING COUNT(*) > 0
    UNION ALL
    SELECT 'recebimento_parcial_sem_quitacao', COUNT(*)::int, COALESCE(SUM(s.total_amount - s.valor_pago), 0)
      FROM public.sicoob_order_settlement_audit s
     WHERE s.pa_id = p_pa_id AND s.ano = p_ano AND s.mes = p_mes
       AND s.status IN ('delivered', 'completed')
       AND s.estado_recebimento IN ('parcial', 'pendente', 'sem_alocacao')
    HAVING COUNT(*) > 0
    UNION ALL
    SELECT 'pedido_concluido_sem_baixa_financeira', COUNT(*)::int, COALESCE(SUM(s.total_amount - s.valor_pago), 0)
      FROM public.sicoob_order_settlement_audit s
     WHERE s.pa_id = p_pa_id AND s.ano = p_ano AND s.mes = p_mes
       AND s.status = 'completed'
       AND NOT s.pagamento_ok
    HAVING COUNT(*) > 0;
END;
$$;

COMMENT ON FUNCTION public.sicoob_budget_close_blockers(uuid, int, int) IS
    'PLB-43 - motivo(s) que impedem encerrar a competencia: verba divergente, pedido entregue sem NF, recebimento parcial sem quitacao e pedido concluido sem baixa financeira.';

-- O fechamento passa a recusar competencia com divergencia. A assinatura cresce
-- em um argumento (com default), entao o overload antigo precisa cair: uma
-- chamada de 3 ou 4 argumentos tem de chegar na versao com a trava.
DROP FUNCTION IF EXISTS public.pa_budget_close_competence(uuid, int, int, boolean);

CREATE OR REPLACE FUNCTION public.pa_budget_close_competence(
    p_pa_id uuid,
    p_ano int,
    p_mes int,
    p_fechar boolean DEFAULT true,
    p_ignorar_divergencias boolean DEFAULT false
)
RETURNS public.pa_budgets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_budget public.pa_budgets%ROWTYPE;
    v_bloqueios text;
BEGIN
    IF NOT public.is_admin((SELECT auth.uid())) THEN
        IF NOT (public.is_gestor_compras() AND public.user_can_access_pa(p_pa_id)) THEN
            RAISE EXCEPTION 'Apenas admin ou gestor de compras do PA pode fechar competência.';
        END IF;
    END IF;

    IF p_fechar AND NOT p_ignorar_divergencias THEN
        SELECT string_agg(format('%s (%s pedido(s), R$ %s)', b.motivo, b.pedidos, b.valor::text), '; ')
          INTO v_bloqueios
          FROM public.sicoob_budget_close_blockers(p_pa_id, p_ano, p_mes) b;

        IF v_bloqueios IS NOT NULL THEN
            RAISE EXCEPTION 'Competência %/% não pode ser encerrada: %.', p_mes, p_ano, v_bloqueios
                USING ERRCODE = '23514';
        END IF;
    END IF;

    UPDATE public.pa_budgets
       SET fechada_em = CASE WHEN p_fechar THEN now() ELSE NULL END,
           fechada_por = CASE WHEN p_fechar THEN auth.uid() ELSE NULL END,
           updated_at = now()
     WHERE pa_id = p_pa_id AND ano = p_ano AND mes = p_mes
     RETURNING * INTO v_budget;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Verba do PA % na competência %/% não existe.', p_pa_id, p_mes, p_ano;
    END IF;

    RETURN v_budget;
END;
$$;

COMMENT ON FUNCTION public.pa_budget_close_competence(uuid, int, int, boolean, boolean) IS
    'PLB-43 - encerra/reencerra a competencia da verba. Recusa encerrar com divergencia de conciliacao tripla, salvo p_ignorar_divergencias (auditado).';

-- A view herda a RLS das tabelas de origem (security_invoker), mas o acesso pelo
-- PostgREST precisa de grant explicito: RLS nao substitui privilegio.
REVOKE ALL ON public.sicoob_order_settlement_audit FROM PUBLIC, anon;
GRANT SELECT ON public.sicoob_order_settlement_audit TO authenticated;

REVOKE ALL ON FUNCTION public.pa_budget_close_competence(uuid, int, int, boolean, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pa_budget_close_competence(uuid, int, int, boolean, boolean) TO authenticated;

REVOKE ALL ON FUNCTION public.sicoob_budget_close_blockers(uuid, int, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sicoob_budget_close_blockers(uuid, int, int) TO authenticated;