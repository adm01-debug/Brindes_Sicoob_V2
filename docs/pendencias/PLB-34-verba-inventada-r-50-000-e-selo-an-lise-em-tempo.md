# PLB-34 — Verba inventada (R$ 50.000) e selo "Análise em Tempo Real"

- Origem: Verba (Plano original, benchmark e backlog)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: o aprovador vê uma verba que a PA não tem.

## Estado real conferido

src/pages/sicoob/orders/OrderDetailPage.tsx:374 passa `allocatedBudget={controller.resources.budget.budget?.verba_total ?? null}` — sem presumir R$ 50.000. src/components/sicoob/orders/OrderBudgetIntelligence.tsx:29-33 define o estado 'unconfigured' com badge 'Verba não configurada' e título 'Análise indisponível' quando não há cadastro. tests/components/data-trust-indicators.test.tsx:55-68 cobre exatamente esse caso e garante `screen.queryByText(/50\.000/)` nulo. grep em src/ não encontrou nenhuma ocorrência do selo 'Análise em Tempo Real'. Validação em produção não executada nesta sessão.

## O que falta (auditoria)

nada — já era a conclusão do audit anterior registrado no próprio doc; confirmado nesta sessão com leitura direta do código e do teste.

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

- NAO INICIADO
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): src/pages/sicoob/orders/OrderDetailPage.tsx:374 passa allocatedBudget={controller.resources.budget.budget?.verba_total ?? null} (não presume R$ 50.000). OrderBudgetIntelligence.tsx:29-33 mostra badge 'Verba não configurada'/'Análise indisponível' quando null. tests/components/data-trust-indicators.test.tsx:60-68 testa exatamente isso e confirma screen.queryByText(/50\.000/) é null. Nenhuma ocorrência de 'Análise em Tempo Real' ou R$ 50.000 hardcoded em src/.
