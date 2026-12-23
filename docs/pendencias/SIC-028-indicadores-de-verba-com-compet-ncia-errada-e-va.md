# SIC-028 — Indicadores de verba com competência errada e valor fixo

- Origem: 3. Verba/orçamento por PA e competência (Fluxos Sicoob)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: P
- Impacto no negocio: o gestor decide olhando um saldo que pode ser fictício.

## Estado real conferido

A ficha já registrava a metade de serviço como resolvida, e está de fato:
`budgetService.getBudgetByPa(paId, period = currentBudgetPeriod())` filtra `ano` e `mes` reais
(`src/services/sicoob/budgetService.ts:15-18,41-47`), sem valor fixo. `readPaBudgetAmounts`
(`src/lib/sicoob/paBudgetState.ts:41-57`) calcula planejada/reservada/comprometida/consumida e
`resolvePaBudgetState` (`:59-68`) classifica `loading | unavailable | configured | unconfigured`.

**A metade de UI estava faltando de verdade.** `PAWalletPage` chamava `readPaBudgetAmounts(budget)` direto
(`src/pages/sicoob/PAWalletPage.tsx:354`) e **nunca** consultava `resolvePaBudgetState` — o helper existia e
era usado só em `OrderBudgetIntelligence.tsx:219` e `OrderDetailPage.tsx:223,316`.

Consequência real: quando a Singular não abre a verba da competência, `getBudgetByPa` devolve `null` e a tela
renderizava **"Verba Mensal R$ 0,00", "Consumido R$ 0,00" e "Saldo Disponível R$ 0,00"**. O gestor lê
"saldo zero" quando o caso é "mês não aberto" — exatamente o "valor fictício" da ficha. Também não havia
tratamento de falha de leitura: erro de consulta caía no mesmo zero silencioso.

## O que falta (auditoria)

Nada. Os três itens que a ficha pedia:

1. **Estado "verba não configurada" sem número inventado** — `BudgetKpis` recebe `unconfigured` e troca o valor
   monetário por "Nao configurada" nos três cartões, com legenda explicando que a Singular ainda não abriu a
   competência. O cartão de saldo passa a dizer "Solicite o aumento de limite para liberar pedidos".
2. **Falha de consulta visível** — `budgetQuery.isError` vira `budgetState === 'unavailable'` e mostra alerta
   destrutivo, distinguindo "falha ao consultar" de "usuário sem posto vinculado".
3. **Rótulo da competência correto** — o cabeçalho já usava `format(new Date(), "MMMM 'de' yyyy")` com
   `America/Sao_Paulo` e o alerta repete essa competência; o filtro do banco usa ano/mês reais, não fixos.
   O rótulo da barra já era "ocupação" (reservado + empenhado + consumido), não "consumo".

## Camadas afetadas

- `src/pages/sicoob/PAWalletPage.tsx` — `BudgetKpis` exportado para teste, `budgetQuery` nomeado, `budgetState`
  derivado do helper existente, dois alertas novos.
- `src/lib/sicoob/paBudgetState.ts` — nenhuma alteração; o helper já fazia o trabalho.
- `src/services/sicoob/budgetService.ts` — nenhuma alteração; a competência já era real.

## Regras de negocio

- Verba da competência não configurada **não** é verba zero: nunca exibir `R$ 0,00` como saldo real.
- Falha de leitura nunca vira zero silencioso: o gestor precisa saber que o número está ausente.
- A competência exibida e a consultada têm de ser a mesma (ano/mês corrente, fuso `America/Sao_Paulo` no
  rótulo; colunas `ano`/`mes` no banco).
- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- Uma tela: `/sicoob/carteira` (Gestão de Verba). Nenhum serviço, tabela ou RPC alterado.
- Sem efeito em pedidos, aprovações ou conciliação — todos leem o mesmo serviço intacto.

## Dependencias

- `resolvePaBudgetState` e `readPaBudgetAmounts` (`src/lib/sicoob/paBudgetState.ts:41,59`).
- Tabela `pa_budgets` com colunas `ano`/`mes`.

## Criterio de aceite

- [x] Competência real na consulta (ano/mês), sem valor fixo.
- [x] Estado "verba não configurada" com texto explicativo e sem número inventado.
- [x] Estado de falha de leitura visível.
- [x] Rótulo correto da competência no cabeçalho.
- [x] Valores reais preservados quando a verba existe.

## Estado final

- **Código**: PRONTO. `tsc --noEmit -p tsconfig.app.json` sem saída; `eslint` em `PAWalletPage.tsx` → 0 erros
  (3 avisos `max-lines-per-function`, herdados: as três funções já passavam de 50 linhas antes).
- **Testes**: novo `tests/pages/PAWalletPage.verba-nao-configurada.test.tsx` → **2/2 passam**.
  Prova de que o teste pega a regressão: trocando `unconfigured ?` por `false ?` no componente, o primeiro caso
  falha; restaurado, volta a 2/2. `tests/lib/paBudgetCompetence.test.ts` → 5/5.
- **Runtime**: NÃO VERIFICADO — não há sessão autenticada no portal nesta sessão; a verificação foi de tipo,
  lint e render em jsdom.
