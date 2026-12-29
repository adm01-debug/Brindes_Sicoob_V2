# QA-02 — Cerca de 40 arquivos e 1.150 casos de teste tautológicos (lógica copiada para dentro do teste)

- Origem: A. Testes unitários (Vitest / Deno) (Testes, CI e infraestrutura)
- Status auditoria: STUB/MOCK | Prioridade: P1 | Esforco: G
- Impacto no negocio: a contagem de testes passa uma falsa sensação de segurança, porque o código de produção pode quebrar com todos esses testes verdes.

## Estado real conferido

RESOLVIDO EM PARTE (PR #1200) — 8 dos 9 arquivos com lógica copiada foram convertidos para import real; o nono foi corretamente mantido.

O escopo real era menor que o anunciado: a varredura encontrou **9 arquivos** com funções locais homônimas de exports em `src/`, não ~40.

| Arquivo | Situação |
|---|---|
| `tests/components/intelligence/commercial-intelligence.test.ts` | importa `getSinceDate`, `filterByProductIds`, `aggregateClients` de `@/hooks/intelligence/intelligenceHelpers` e `formatCurrency` de `@/lib/format` |
| `tests/pages/QuoteBuilder.test.ts` | reescrito (175→92 linhas) em torno de `formatUnitPrice`/`formatCurrency` reais, `consolidateQuoteItems`, `findKnownHex` |
| `tests/hooks/useProducts.test.ts` | importa `detectColorGroup`/`parseMaterials` reais; `getStockStatus` local removida (sem equivalente em `src/`) |
| `tests/stock-performance.test.ts` | importa `filterStockProducts` real |
| `tests/stock-module.test.tsx` | importa `toNumber` de `@/hooks/stock/stockFetcher` |
| `tests/lib/telemetry-logic.test.ts` | importa `formatDuration` real |
| `tests/components/pages/PageUtilities.test.ts` | importa `formatCNPJ` de `@/lib/format` |
| `tests/hooks/useDiscountApproval.test.ts` | importa `formatCurrency` real |
| `tests/rls/telemetry-logs-connections-access.test.ts` | **mantido** — o `isSupervisorOrAbove` local reflete a função SQL `public.is_supervisor_or_above`, que não tem equivalente em TypeScript. Não é teste tautológico. |

### Bug de produção revelado pelo QA-02

Ao trocar a cópia por `filterStockProducts` real (`src/hooks/useVariantStock.ts`), o teste passou a falhar e expôs um bug real: `StockFilters.status` é tipado `StockStatus | 'all'` e `defaultStockFilters.status = 'all'`. Como `'all'` é truthy, o `if (filters.status)` caía em `variants.some(v => v.status === 'all')` → sempre `[]`. **O painel de estoque abria vazio, e o botão "limpar filtros" também zerava a lista.** Corrigido com o predicado `hasStatusFilter()`.

### Verificação
- Suíte completa: 8.682 testes, 974 arquivos, 0 falhas
- `tsc --noEmit -p tsconfig.app.json`: limpo
- `eslint` nos arquivos tocados: sem erros introduzidos

## O que falta (auditoria)

substituir as cópias pelo import real (Deno compartilhado via módulos puros, hooks via `renderHook`) ou excluir os arquivos. Renomear `tests/e2e/` e corrigir `docs/TESTING.md`.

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

- RESOLVIDO EM PARTE — PR #1200 (merge travado por inconsistência no `ci.yml`, ver comentário na PR)
