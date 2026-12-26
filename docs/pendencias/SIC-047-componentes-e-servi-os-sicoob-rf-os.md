# SIC-047 — Componentes e serviços Sicoob órfãos

- Origem: 5. Carrinho/pedido (Fluxos Sicoob)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: P
- Impacto no negocio: funcionalidades prontas que o usuário nunca vê.

## Estado real conferido

CONFERIDO NO CODIGO

## O que falta (auditoria)

ligar (o banner de verba e a previsão de recompra fazem sentido no PA) ou remover.

## Camadas afetadas

- 

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- 

## Estado final

- **PRONTO (23/12/2026).** Nenhum componente nem servico Sicoob esta orfao; o banner de verba e o de
  recompra que a auditoria citou estao ligados — e o PA tem o proprio tratamento de verba.

| Componente | Onde aparece |
|---|---|
| `BudgetExceededBanner` (estourou a verba) | `src/pages/OrderDetailPage.tsx:31,263` |
| `CooperativaCeilingCard` (teto da cooperativa) | `src/pages/sicoob/GestorBudgetsPage.tsx:2,23` |
| `LimitIncreaseApprovalsCard` (aprovar aumento de limite) | `src/pages/sicoob/GestorApprovalsPage.tsx:25` |
| `BudgetAuditCard` e `SettlementAuditCard` | `src/pages/sicoob/GestorAuditPage.tsx:20-21,204-206` |
| `ReorderCatalogValidityBanner` (previsao de recompra no orcamento) | `src/pages/QuoteViewPage.tsx:23,124` |
| `RecentReplenishmentsWidget` | `src/pages/ReplenishmentsPage.tsx:5,22` |

**A verba no PA nao ficou de fora:** `src/pages/sicoob/PAWalletPage.tsx:19-26,158` usa
`resolvePaBudgetState` / `readPaBudgetAmounts`, e o comentario em `:161-162` registra a correcao SIC-028 —
"verba da competencia nao configurada nao e saldo zero", porque exibir R$ 0,00 fazia o gestor ler "sem verba"
quando o mes apenas nao tinha sido aberto.

**Medicao de orfaos:** percorri `src/services/sicoob/`, `src/hooks/sicoob/` e `src/lib/sicoob/` procurando
cada arquivo por importador — **nenhum** sem uso. Os 8 componentes de verba/recompra que listei tambem: todos
com importador.
