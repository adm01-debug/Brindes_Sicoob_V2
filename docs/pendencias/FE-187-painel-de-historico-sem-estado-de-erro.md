# FE-187 — Painel de historico do orcamento apresentava falha de rede como "sem historico"

- Origem: Auditoria de PRs descartadas (18/12/2026) — PR #187, fechada sem merge
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: P
- Impacto no negocio: quando a consulta do historico falhava, a tela dizia "Nenhum historico
  disponivel". O vendedor concluia que o orcamento nao tinha rastro de alteracao nenhum — num painel que
  existe justamente para provar quem mexeu no que, e com o selo "Auditado" nas entradas. Diagnostico
  errado em cima de dado de auditoria.

## Estado real conferido (18/12/2026)

Medido em `origin/main`. **Este e um caso de regressao da propria `main`, nao de PR mal fechada.**

- `src/hooks/useQuoteHistory.ts:70-72` (antes do fix) engolia a falha: `console.error` e `return []`. Nao
  havia nenhum sinal de erro no retorno do hook — so `history` e `isLoading`.
- `src/components/quotes/QuoteHistoryPanel.tsx:80-103` (antes do fix) tinha exatamente dois ramos antes da
  lista: `if (isLoading)` e `if (history.length === 0)`. Falha e vazio caiam no mesmo.
- O estado de erro **existia** e foi perdido: `src/components/quotes/QuoteHistoryTimeline.tsx` tinha
  `if (isError)` com `role="alert"`, o texto "Nao foi possivel carregar o historico deste orcamento." e o
  botao "Tentar novamente" (`git show bbef329e3^:src/components/quotes/QuoteHistoryTimeline.tsx`,
  linhas 114-128). O commit `bbef329e3` apagou o arquivo.
- Agravante documental: `docs/RECUPERACAO/prs.md` (entrada da PR #187) dava o item como **obsoleto**,
  justamente porque "o estado de erro com retry ja esta na main". Era verdade quando a entrada foi
  escrita; deixou de ser quando o arquivo foi apagado, e o ledger nunca foi corrigido. A entrada foi
  atualizada no mesmo commit deste fix.

## O que foi feito

1. `useQuoteHistory` passa a expor `isError`, zerado no inicio de cada `fetchHistory` e ligado no `catch`.
   O retorno de `fetchHistory` continua `[]` em falha — contrato inalterado para os outros consumidores
   (`PdfGenerationDialog.tsx` so usa `logPdfGenerated`).
2. `QuoteHistoryPanel` ganha o ramo `isError` **antes** do ramo de vazio, com `role="alert"`, o mesmo
   texto do componente apagado e o botao "Tentar novamente" chamando `fetchHistory(quoteId)`.

Teste: `tests/components/quotes/QuoteHistoryPanel.erro.test.tsx` (4 casos).

## Evidencia verificada

- `npx vitest run tests/components/quotes/QuoteHistoryPanel.erro.test.tsx` → **4 passed**.
- Regressao provada, nao suposta: revertendo o hook e o painel, **2 dos 4** falham (os outros 2 sao os
  casos de nao-regressao — vazio de verdade e carga com sucesso — que passam dos dois lados).
- `npx vitest run tests/hooks/useQuoteHistory.test.ts` → sem regressao no hook.
- `node scripts/tscheck-files.mjs` nos arquivos tocados → `0 erro(s)`.
- `npm run lint:baseline` e `npm run typecheck:baseline` → sem regressao.

## Proximo passo conhecido, fora deste escopo

A mesma entrada do ledger aponta um item real que **continua aberto**: `formatLedgerError`, usado por
`.github/workflows/migration-ledger-drift.yml`, redige menos que o redator da PR #187 — medido na
auditoria anterior, 5 de 7 vetores de segredo passam sem redacao, incluindo URL de Postgres com senha e
`service_role_key`. Repositorio publico, log do Actions publico. E assunto proprio (gate de CI), nao entra
nesta PR.

## Estado final

RESOLVIDO — estado de erro recuperado e coberto por teste; o ledger que dava o item como obsoleto foi
corrigido.
