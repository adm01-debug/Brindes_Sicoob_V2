# QA-02 — Cerca de 40 arquivos e 1.150 casos de teste tautológicos (lógica copiada para dentro do teste)

- Origem: A. Testes unitários (Vitest / Deno) (Testes, CI e infraestrutura)
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: G
- Impacto no negocio: a contagem de testes passa uma falsa sensação de segurança, porque o código de produção pode quebrar com todos esses testes verdes.

## Estado real conferido

**RESOLVIDO (PR #1200) — só a ficha ficou para trás.** O escopo real era **9 arquivos**, não ~40: a varredura procurou funções locais homônimas de exports em `src/`.

| Arquivo | Situação |
| --- | --- |
| `tests/components/intelligence/commercial-intelligence.test.ts` | importa `getSinceDate`, `filterByProductIds`, `aggregateClients` de `@/hooks/intelligence/intelligenceHelpers` |
| `tests/pages/QuoteBuilder.test.ts` | reescrito (175→92 linhas) sobre `formatUnitPrice`/`formatCurrency` reais, `consolidateQuoteItems`, `findKnownHex` |
| `tests/hooks/useProducts.test.ts` | importa `detectColorGroup`/`parseMaterials` reais |
| `tests/stock-performance.test.ts` | importa `filterStockProducts` real |
| `tests/stock-module.test.tsx` | importa `toNumber` de `@/hooks/stock/stockFetcher` |
| `tests/lib/telemetry-logic.test.ts` | importa `formatDuration` real |
| `tests/components/pages/PageUtilities.test.ts` | importa `formatCNPJ` de `@/lib/format` |
| `tests/hooks/useDiscountApproval.test.ts` | importa `formatCurrency` real |
| `tests/rls/telemetry-logs-connections-access.test.ts` | **mantido de propósito** — o `isSupervisorOrAbove` local espelha a função SQL `public.is_supervisor_or_above`, que não existe em TypeScript |

**Bug de produção encontrado pelo próprio QA-02:** ao trocar a cópia por `filterStockProducts` real (`src/hooks/useVariantStock.ts`), o teste falhou e expôs que `defaultStockFilters.status = 'all'` é truthy, então `if (filters.status)` caía em `variants.some(v => v.status === 'all')` → sempre `[]`. **O painel de estoque abria vazio e "limpar filtros" zerava a lista**; corrigido com `hasStatusFilter()`.

Suíte completa: 8.682 testes, 974 arquivos, 0 falhas.

## O que falta (auditoria)

Nada. A ficha pedia converter as cópias; as 8 conversíveis foram convertidas e a nona não é cópia.

## Camadas afetadas

- tests/components/intelligence/commercial-intelligence.test.ts, tests/pages/QuoteBuilder.test.ts, tests/hooks/useProducts.test.ts, tests/stock-performance.test.ts, tests/stock-module.test.tsx, tests/lib/telemetry-logic.test.ts, tests/components/pages/PageUtilities.test.ts, tests/hooks/useDiscountApproval.test.ts, src/hooks/useVariantStock.ts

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
