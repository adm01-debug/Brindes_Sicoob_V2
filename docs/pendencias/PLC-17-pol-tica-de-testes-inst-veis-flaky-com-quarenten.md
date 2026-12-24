# PLC-17 — Política de testes instáveis (flaky) com quarentena e prazo

- Origem: B. Qualidade de código e testes (Planos de melhorias e correções)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: P
- Impacto no negocio: testes desligados ficam desligados para sempre.

## Estado real conferido

IMPLEMENTADO em `scripts/check-test-quarantine.mjs` + `tests/QUARENTENA.md`.

Antes: nao existia registro nenhum. `.skip` / `.todo` / `.only` e `quarentena:` eram
usados sem dono, sem prazo e sem motivo, e nada falhava quando a quarentena vencia.

## O que foi entregue

- `tests/QUARENTENA.md` — contrato (o que e quarentena, quem e o dono, prazo maximo)
  e a tabela unica `| Arquivo | Dono | Prazo | Motivo |`.
- `scripts/check-test-quarantine.mjs` — vigia, com 4 achados:
  - `skip-sem-quarentena` — `.skip`/`.todo`/`.only`/`quarentena:` no codigo sem linha no registro;
  - `quarentena-fora-do-registro` / `registro-obsoleto` — linha sem arquivo, arquivo sem linha;
  - `quarentena-vencida` — prazo anterior a hoje (`--hoje=AAAA-MM-DD` para testar).
- `tests/scripts/check-test-quarantine.test.ts` — 6 testes, incluindo os dois lados da mutacao.
- Steps no `ci.yml` e registro em `scripts/rules/rules/checkers.mjs` (`gate-test-quarantine`).

O vigia mascara literais de string antes de procurar o padrao de skip: varios gates deste
repo testam o proprio padrao (`check-smoke-tags.test.ts`, `check-critical-test-skip-budget.test.ts`),
entao `it.skip('x')` aparece dentro de string — inclusive template literal de varias linhas.

## Camadas afetadas

- CI (`ci.yml`), `scripts/`, `tests/`, `docs/pendencias/_ordem.md`

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- Nenhum codigo de producao. O gate roda sobre `tests/` e falha o build quando aparece skip sem registro.

## Dependencias

- `scripts/rules/rules/checkers.mjs` (registro de gates)

## Criterio de aceite

- [x] Existe registro de quarentena com dono, prazo e motivo.
- [x] Skip sem registro falha o CI.
- [x] Quarentena com prazo vencido falha o CI.
- [x] Registro orfao (linha sem arquivo) falha o CI.
- [x] Mutation proof: plantado skip -> exit 1; removido -> exit 0.

### Flake de causa conhecida corrigido (não só quarentenado)

`tests/scripts/check-edge-allowlist-coverage.test.ts` chamava `medirFuro()` — varredura
do repo inteiro, ~3 s — dentro de **cada** `it` do bloco de estado medido. Sob a carga da
suíte completa passava do `testTimeout` de 5 s e derrubava a rodada:

```
× o baseline versionado bate com o furo de hoje 5578ms
```

O repositório não muda durante a execução, então a medição foi para um `beforeAll`
com 60 s de folga. Antes: `1 failed | 708 passed`. Depois: `709 passed (63 files)`
em 10,2 s (antes 16,5 s). O baseline em si não mudou — o teste reprovava por tempo,
não por divergência.

## Verificado

- `node scripts/check-test-quarantine.mjs` -> 0 quarentena(s) vigiada(s), exit 0.
- `npx vitest run tests/scripts/check-test-quarantine.test.ts` -> 6/6.
- `npx vitest run tests/scripts/` -> 60 arquivos, 686/686.
- `actionlint .github/workflows/ci.yml` -> limpo.

## Estado final

- PRONTO
