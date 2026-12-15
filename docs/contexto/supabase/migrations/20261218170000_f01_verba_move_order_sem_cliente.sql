-- F-01: quem apenas enxerga o pedido Sicoob conseguia movimentar a verba dele
-- por fora do fluxo. pa_budget_move_order so checava
-- sicoob_current_actor_can_read_order e repassava p_para_estado para
-- pa_budget_apply_state, que aceita 'liberado' - ou seja, o vendedor que criou
-- o pedido ou o gerente do PA conseguia liberar a verba reservada pela API e
-- abrir saldo para novos pedidos, furando o teto de gasto.
--
-- Nenhuma tela chama esta funcao: o fluxo normal move a verba pelos gatilhos
-- validate_sicoob_order_budget / tg_sicoob_order_budget_after_insert, que
-- chamam pa_budget_apply_state direto. Sem uso legitimo pelo cliente, o
-- EXECUTE de authenticated sai. service_role e postgres permanecem, para uso
-- interno (edge, script de operacao).

REVOKE EXECUTE ON FUNCTION public.pa_budget_move_order(uuid, text, text) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.pa_budget_move_order(uuid, text, text) FROM anon;

COMMENT ON FUNCTION public.pa_budget_move_order(uuid, text, text) IS
  'Movimento manual da verba do pedido: uso interno (service_role). Cliente nao executa (F-01).';
