# PLC-66 — O CRM nativo perdeu o teto de reenvio que o Bitrix tinha

- Origem: auditoria de branches/PRs de agentes de IA (23/12/2026) — regressão da PLC-42 (#1138)
- Status auditoria: RESOLVIDO (migration + harness) | Prioridade: P1 | Esforco: P
- Impacto no negocio: um vendedor (ou duas abas abertas, ou um reload no meio do clique) conseguia
  reenviar o mesmo orçamento para o CRM sem limite. Cada reenvio dispara a RPC `sync_quote_to_crm`,
  que cria/atualiza o negócio e escreve na trilha do orçamento — e o negócio passava a ser reescrito
  com dado que podia ter envelhecido no meio do caminho.

## Estado real conferido

### 1. O teto existia só no lado que foi apagado

`supabase/functions/sync-quote-bitrix/sync-rules.ts` (branch arquivada `arquivo/20261223/tmp-p1105`)
declarava `CRM_SYNC_RATE_LIMIT = { maxRequests: 5, windowSeconds: 60 }`, aplicado pela edge
`sync-quote-bitrix`. A PLC-42 substituiu a edge pela RPC `sync_quote_to_crm` e levou **só** a
elegibilidade de status (`CRM_SYNC_ELIGIBLE_STATUSES`), não o teto.

Hoje o único freio é de interface: `mutation.isPending` (`src/hooks/quotes/useQuoteCrmSync.ts:117`)
e a fila de retentativa em localStorage (`src/lib/crmSyncQueue.ts:16,97`). Recarregar a página, abrir
duas abas ou chamar a RPC direto passa por cima dos dois.

### 2. A trilha nunca registrava o reenvio

Herança da PLC-42: `v_snapshot` é montado com os valores **novos** (o que vai para o CRM) e comparado
com `v_deal`, a linha **recém-escrita** — comparação do valor consigo mesmo, que só divergia quando um
`COALESCE` do upsert trocava o campo (`freight`, `products`). Resultado no banco real: um negócio com
o valor indo de 1000 a 1004 em cinco reenvios, e **uma** linha na trilha.

Além disso a PLC-42 gravava `INSERT INTO public.quote_history` direto. A tabela tem RLS ligada e
**somente** a policy de SELECT (`quote_history_select_scope`, `supabase/schema-baseline.sql:45086`) —
o INSERT seria negado ao papel `authenticated`. A via autorizada é
`public.append_quote_history_note(...)` (SECURITY DEFINER, `schema-baseline.sql:532`), que já aceita
a ação `sync_success`.

## O que foi feito

`supabase/migrations/20261223120000_plc66_teto_de_reenvio_no_crm_nativo.sql` recria
`sync_quote_to_crm` com:

1. **Teto 5/60s por orçamento**: conta `quote_history` em que `action = 'sync_success'` e
   `metadata->>'channel' = 'crm_nativo'` nos últimos 60 segundos; a 6ª chamada levanta erro
   `55000` com "5 vezes no ultimo minuto". Tentativa barrada não grava, então não infla a contagem.
2. **Comparação correta da foto**: `v_existing` (negócio anterior) contra `v_snapshot` (valores novos).
   Sem mudança real o reenvio não escreve trilha — o botão pode ser clicado à vontade sem sujar o
   histórico do orçamento.
3. **`freight = COALESCE(EXCLUDED.freight, d.freight)`** no upsert: um freight nulo reescrevia com
   NULL e o reenvio do mesmo estado virava "mudança".
4. **Escrita da trilha pela via autorizada** `append_quote_history_note`, com `channel = crm_nativo`.

## Verificação

`scripts/qa/simular-teto-reenvio-crm.py` — 12 checagens em Postgres descartável
(`supabase/postgres`), com as DDLs reais de `quotes`, `quote_items`, `quote_item_personalizations`,
`crm_deals`, `quote_history` e `append_quote_history_note`:

| Checagem | Resultado |
|---|---|
| `plc66_aplica` | verde |
| `cinco_primeiras_passam` | verde |
| `negocio_criado` / `um_negocio_por_orcamento` | verde |
| `negocio_reflete_orcamento` | verde |
| `trilha_com_cinco_eventos` | verde |
| `sexta_barrada` | verde |
| `barrada_nao_conta` | verde |
| `negocio_nao_duplicou` | verde |
| `reabre_depois_de_60s` | verde |
| `teto_por_orcamento` | verde |
| `canal_legado_nao_conta` | verde |

Prova de que o harness morde (mutação da migration, executada em 23/12/2026):

- removendo o `IF v_recent >= 5 THEN …` → `sexta_barrada` e `teto_por_orcamento` **vermelhos**;
- trocando `v_existing` por `v_deal` na comparação → `trilha_com_cinco_eventos`, `sexta_barrada` e
  `barrada_nao_conta` **vermelhos**.

## Pendente

A migration não foi aplicada em produção: é DDL, então entra pelo caminho oficial (PR aberta para
liberação do dono) e só depois disso o teto vale no sistema em uso.
