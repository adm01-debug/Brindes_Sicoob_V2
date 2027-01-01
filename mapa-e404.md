# E404 ? tabela caminho de grava??o x valida??o (leitura de c?digo)

## Caminhos de grava??o em public.quotes
1. RPC save_quote_atomic(p_quote, p_items, p_quote_id, p_expected_row_version, p_history) ? chamada direta (legado) e por save_quote_atomic_idempotent_attested / _idempotent / _attested.
2. UPDATE/INSERT direto em public.quotes (PostgREST ou SQL de usu?rio autenticado) ? sujeito aos gatilhos e RLS.
3. Transi??es de status / efetiva??o do pedido (confirm_sicoob_order etc. caminho de convers?o).
4. Edi??o posterior do or?amento por update (QuoteService.update ? RPC) e aumento de valor.

## Validacao no servidor (main)
- Gatilho zzzz_quote_respects_pa_alcada (BEFORE INSERT OR UPDATE OF total, status em public.quotes) ? public.quote_respects_pa_alcada() SECURITY INVOKER:
  * PA do or?amento: NEW.pa_id (preenchido por trg_quote_inherit_seller_scope) ou profiles.pa_id via profiles.user_id = auth.uid();
  * compet?ncia = COALESCE(NEW.created_at, now()) em America/Sao_Paulo (E650: 20261230103000 corrigiu fuso);
  * helper pa_verba_estado_para_orcamento(pa_id, competencia, quote_id) SECURITY DEFINER: l? pa_budgets da compet?ncia, planejada = COALESCE(NULLIF(verba_planejada,0), verba_total,0), disponivel = planejada - reservada - comprometida - consumida, em_voo = soma de quotes do PA em status comerciais (pending, sent, pending_approval, pending_singular_approval, approved, approved_singular), mesma compet?ncia, excluindo o pr?pio or?amento e apagados/vers?es antigas;
  * v?lido quando: status comercial (pending/sent/pending_approval/pending_singular_approval) na entrada ou quando total aumenta para or?amento j? comercial;
  * limite_alcada > 0 e total > limite_alcada ? exce??o 23514 "O or?amento (...) supera a al?ada (...)";
  * verba estourada: planejada > 0 e total + em_voo > disponivel ? exce??o 23514 verba do PA;
  * compet?ncia sem linha em pa_budgets ? exce??o 23514 "verba ... n?o foi configurada";
  * bypass para postgres, supabase_admin, service_role, supabase_storage_admin.
- E650 (20261230103000): corrigiu fuso da compet?ncia (America/Sao_Paulo) na validade e na verba. N?o refazer.
- Pre?o: 20261117092000 quote_price_attestation_gate (attestation de pre?o ao salvar); SIC-051 (idempot?ncia/edi??o); tributos PLB-10 e campanha PLB-13 dentro de save_quote_atomic.

## O que a main ainda N?O valida no servidor (hip?tese a comprovar no banco descart?vel)
- desconto em reais / percentual acima da al?ada: o gatilho s? compara quotes.total com limite_alcada. Se um vendedor envia discount_amount alto e total baixo (ou discount_amount sem respaldo), n?o h? trava de desconto x al?ada no servidor. Falta medir:
  * discount_amount negativo ou acima do subtotal;
  * discount_amount em R$ provocando total abaixo do limite de al?ada enquanto o desconto em R$ ou % ultrapassa a al?ada.
- Verificar em QuoteService/create/update e no payload save_quote_atomic como subtotal, discount_amount e total s?o aceitos do navegador (p_quote jsonb) ? se o banco recalcula ou confia no total enviado.

## Produ??o (passo 7)
- Projeto cfmzkthhgliqelozlmwu (confirmar via consulta.py). Consultas pg_get_functiondef / pg_trigger / pg_policies de quotes, quote_respects_pa_alcada, pa_verba_estado_para_orcamento, save_quote_atomic e afins; ledger: ?ltima vers?o.
