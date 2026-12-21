# SIC-458 — Verba servida do cache virava teto errado no pedido de aumento

- Origem: Auditoria de PRs descartadas (18/12/2026) — PR #458, fechada sem merge
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: P
- Impacto no negocio: o PA e o gestor liam numeros diferentes para o mesmo pedido de aumento de verba, e
  o teto gravado no pedido podia nascer de uma verba defasada — ou seja, o gestor aprovava um valor que
  nao era o que o PA quis pedir.

## Estado real conferido (18/12/2026)

Medido em `origin/main`. A refutacao adversarial do achado da PR #458 nao o derrubou: as duas perdas
abaixo estavam, as duas, na `main`.

### 1. Rotulo errado: o total exibido como se fosse o acrescimo

- `src/services/sicoob/approvalService.ts:294-295` grava
  `requested_limit = Number(currentLimit ?? 0) + adicional`, arredondado a centavos. Ou seja,
  `requested_limit` e o **teto total** pedido, nao o acrescimo.
- `src/components/sicoob/LimitIncreaseApprovalsCard.tsx:31-32` — a fila do gestor sempre calculou a
  diferenca: `delta = (requested_limit ?? 0) - (current_limit ?? 0)`.
- `src/pages/sicoob/PAWalletPage.tsx:100` (antes do fix) exibia
  `Aumento de {formatCurrency(request.requested_limit || 0)}` — o total, sob o rotulo "Aumento de".

Com `current_limit` 50.000 e `requested_limit` 80.000, o gestor via "R$ 30.000,00" e o PA via
"Aumento de R$ 80.000,00", para a mesma linha.

### 2. Verba defasada virando base do pedido seguinte

- `PAWalletPage.tsx:343` passa `amounts.planejada` como `currentLimit` para
  `createLimitIncreaseRequest`, e e desse valor que sai o `requested_limit` gravado.
- A query `['pa-budget', paId, user?.id]` (`PAWalletPage.tsx:325-334`, antes do fix) nao declarava
  nenhuma opcao de frescor, entao herdava o padrao global de `src/lib/query-config.ts`:
  `refetchOnMount: false`, `refetchOnWindowFocus: false`, `refetchOnReconnect: false`,
  `staleTime: CACHE_TIMES.PRODUTOS` (5 min) e `gcTime` de 10 min.
- `grep -rn "pa-budget" src/` devolvia **apenas** a propria chave em `PAWalletPage.tsx` — nenhuma
  invalidacao em todo o `src/`. Nada no app jamais marcava essa verba como obsoleta.

Resultado: uma decisao da Singular tomada enquanto a aba do PA estava aberta nao chegava a tela, e o
pedido seguinte era gravado com `current_limit` velho — teto errado em `limit_increase_requests`.

## O que foi feito

`src/pages/sicoob/PAWalletPage.tsx`:

1. `acrescimoDoPedido(request) = (requested_limit ?? 0) - (current_limit ?? 0)` — a mesma conta da fila
   do gestor. O rotulo "Aumento de" passa a mostrar o acrescimo, e o total vira contexto na linha de
   baixo (`50.000,00 → 80.000,00`), para o PA nao perder a informacao.
2. A query `pa-budget` declara `refetchOnMount: 'always'` e `refetchOnWindowFocus: true`. Custa uma
   leitura por montagem/foco e impede que a base do pedido venha de cache de ate 5 minutos.
3. `createRequest.onSuccess` invalida `['pa-budget']` alem de `['budget-requests']` — o proximo pedido
   nasce da verba recem-lida.

Teste: `tests/pages/pa-wallet-aumento-de-verba.test.tsx` (4 casos). O `QueryClient` do teste replica os
padroes de producao (`staleTime` 5 min, `refetchOnMount: false`), senao o default do TanStack
(`staleTime` 0) ja rebuscaria e o teste nao distinguiria nada.

## Evidencia verificada

- `npx vitest run tests/pages/pa-wallet-aumento-de-verba.test.tsx` → 4 passed.
- Regressao provada, nao suposta: revertendo so o rotulo e as opcoes de frescor, 3 dos 4 testes falham;
  removendo so o `invalidateQueries(['pa-budget'])`, falha exatamente o 4.
- `npx vitest run tests/components/sicoob/LimitIncreaseApprovalsCard.test.tsx` → sem regressao na fila
  do gestor.
- `node scripts/tscheck-files.mjs` nos arquivos tocados → 0 erro.
- `npm run lint:baseline` e `npm run typecheck:baseline` → sem regressao.

## Estado final

RESOLVIDO — as duas perdas da PR #458 recuperadas e cobertas por teste.
