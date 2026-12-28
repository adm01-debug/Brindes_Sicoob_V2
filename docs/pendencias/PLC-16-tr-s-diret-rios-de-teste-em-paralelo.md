# PLC-16 — Três diretórios de teste em paralelo

- Origem: B. Qualidade de código e testes (Planos de melhorias e correções)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: M
- Impacto no negocio: custo de manutenção e risco de suítes esquecidas.

## Estado real conferido

IMPLEMENTADO. Os três diretórios eram `tests/` (a suite principal), `src/tests/` e
`src/components/products/__tests__/`. O Vitest coletava os três, então nada quebrava — e por
isso o terceiro diretório nunca saía.

**Achado que justifica o trabalho:** dois arquivos se chamavam `useFavorites.test.ts`, um em
`tests/hooks/` e outro em `src/tests/hooks/`, e **testavam coisas diferentes** — o de `src/`
cobria `localStorage` corrompido (payload inválido, itens nulos, lista parcial) e o de `tests/`
não. Consolidar às cegas teria apagado três casos de resiliência. Foram preservados como
`useFavorites-basico.test.ts` e `useFavorites-resiliencia.test.ts`.

**Segundo achado:** `docs/historico/scripts-revisao/pendencias-2026-09-12.cenarios.test.tsx`
continha três regressões reais (S07 agregação de estoque, S08 update com zero linhas, S09 reset
de logout limpa o escopo), arquivadas junto dos scripts e **nunca executadas** — o Vitest só
coletava `tests/`, `e2e/` e `supabase/functions/`. Resgatadas para
`tests/hooks/kit-regressoes-S07-S09.test.tsx`; as três passam.

## O que foi entregue

| Entrega | Arquivo |
| --- | --- |
| Os 5 testes de `src/` movidos para `tests/`, sem perder nenhum caso | `tests/hooks/`, `tests/components/` |
| Regressões S07–S09 resgatadas do histórico | `tests/hooks/kit-regressoes-S07-S09.test.tsx` |
| Gate que impede o terceiro diretório voltar | `scripts/check-test-layout.mjs` |
| 7 testes do gate | `tests/scripts/check-test-layout.test.ts` |
| Registro e step de CI | `scripts/rules/rules/checkers.mjs`, `.github/workflows/ci.yml` |

Convenção vigiada: `tests/` para frontend e lib, `e2e/` para Playwright,
`supabase/functions/` para Deno. Qualquer `*.test.*`/`*.spec.*` fora desses caminhos reprova.

## Camadas afetadas

- `scripts/`, `tests/`, `src/` (só testes removidos de lá), `.github/workflows/ci.yml`

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- Nenhum código de produção. Os testes movidos não mudaram de conteúdo, só de caminho.

## Criterio de aceite

- [x] Um diretório só para teste, com gate que falha se aparecer outro.
- [x] Nenhum teste perdido na consolidação (duas versões do `useFavorites` preservadas).
- [x] Suíte que estava órfã em `docs/` voltou a rodar.

## Verificado

```
node scripts/check-test-layout.mjs      -> nenhum teste fora do diretório único
npx vitest run tests/scripts/check-test-layout.test.ts -> 7/7
npx vitest run                          -> 987 arquivos / 8806 testes verdes (2a rodada)
actionlint .github/workflows/ci.yml     -> limpo
```

A primeira rodada completa deu 2 falhas (`check-edge-allowlist-coverage` e
`product-registration-catalogo-somente-leitura`); as duas passam isoladas e a segunda rodada
completa ficou 100% verde. É o teste de allowlist medindo com 3,2 s por chamada de `medirFuro()`
contra o `testTimeout` de 5 s — flake de carga, não regressão. Registrado em PLC-17.

## Estado final

- PRONTO
