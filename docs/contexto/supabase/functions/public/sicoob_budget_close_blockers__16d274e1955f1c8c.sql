CREATE OR REPLACE FUNCTION public.sicoob_budget_close_blockers(p_pa_id uuid, p_ano integer, p_mes integer)
 RETURNS TABLE(motivo text, pedidos integer, valor numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
