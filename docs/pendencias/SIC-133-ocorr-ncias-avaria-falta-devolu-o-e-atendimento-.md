# SIC-133 — Ocorrências (avaria, falta, devolução) e atendimento ligado ao pedido

- Origem: 14. Logística/entrega (Fluxos Sicoob)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: G
- Impacto no negocio: a avaria registrada não vira reposição nem crédito; fica sem dono.

## Estado real conferido

**A ficha estava desatualizada.** A abertura e a transição de ocorrência já
existiam (`src/hooks/sicoob/useOrderIncidents.ts`, RPCs `sicoob_open_order_incident`
e `sicoob_transition_order_incident`), e a baixa por item foi criada pela PLB-27
(`supabase/migrations/20261213130000_plb27_baixa_ocorrencia_por_item.sql`), com
envio repetido corrigido em `20261218220000`.

O que **realmente** faltava: `git grep valor_afetado` mostrava o valor sendo lido
apenas em `OrderIncidentsTab.tsx:223` e `:321` — dentro do pedido, um por um. Nada
consolidava. Consequência de negócio: crédito e reembolso concedidos ao cooperado
não chegavam ao financeiro, e a avaria ficava sem contrapartida contábil.

## O que falta (auditoria) — entregue

- `src/lib/sicoob/incident-reconciliation.ts` — regra pura: separa **devolução em
  dinheiro** (`credito` + `reembolso`) de **reposição em mercadoria** (`reposicao`
  + `coleta`), exclui baixa revogada dos totais mas conta quantas foram revogadas,
  soma em centavos (sem erro de ponto flutuante), e calcula taxa de devolução com
  `null` quando não há faturamento — evita "∞%" na tela.
- `supabase/migrations/20261221190000_sic133_reconciliacao_financeira_ocorrencias.sql`
  — `sicoob_incident_reconciliation(p_from, p_to)`, `SECURITY INVOKER` **de
  propósito**: a RLS existente (`sicoob_current_actor_can_read_order`) continua
  filtrando o que cada usuário vê. `EXECUTE` revogado de PUBLIC/anon.
- `src/hooks/sicoob/useIncidentFinancialSummary.ts` — consome a RPC.
- `src/pages/sicoob/reports/SicoobKpiPage.tsx` — card "Reconciliação de
  Ocorrências": devolvido, reposto, baixas revogadas, com faixa de alerta
  (≥5% crítico, ≥2% atenção).
- `tests/lib/sicoob/incident-reconciliation.test.ts` — 10 testes.

## Decisão de arquitetura

`total_amount` do pedido **não** é reescrito: `validate_sicoob_order_budget`
(`20260911143000`) proíbe alterar valor depois da confirmação, porque a verba do
PA já foi consumida. A reconciliação é leitura derivada — o pedido permanece como
foi faturado, e o que voltou aparece como linha própria. É o único desenho
compatível com o congelamento de verba.

## Camadas afetadas

- Banco: RPC nova (1 migration)
- Front: lib de regra, hook, card no painel de KPI do gestor

## Regras de negocio

- Crédito/reembolso = saída de caixa; reposição/coleta = custo de mercadoria. Nunca
  somar os dois num único total "devolvido".
- Baixa revogada não conta, mas precisa aparecer — revogação repetida indica erro
  de operação.
- Ocorrência `sem_acao` entra no total afetado e em nenhum outro balde.

## Raio de impacto

- `SicoobKpiPage` (card novo), nenhuma tela existente alterada.
- RPC aditiva: nada que já chamava ficou diferente.

## Dependencias

- PLB-27 (tabela `sicoob_order_item_incident_outcomes`) — no `main`.
- SIC-114 (avisos de ocorrência) — mesma PR.

## Criterio de aceite

- [x] Devolução e reposição em totais separados
- [x] Revogada fora dos totais
- [x] Sem faturamento → taxa nula, não infinita
- [x] RLS continua valendo (INVOKER)
- [ ] Migration aplicada em produção — **NÃO VERIFICADO** (sem credencial nesta sessão)

## Estado final

- PRONTO (código + testes). Aplicação da migration em produção pendente.
