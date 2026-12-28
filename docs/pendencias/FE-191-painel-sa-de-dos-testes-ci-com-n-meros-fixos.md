# FE-191 — Painel "Saúde dos Testes & CI" com números fixos

- Origem: 19. Outros módulos (Frontend núcleo)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: M
- Impacto no negocio: dá falsa sensação de qualidade a quem audita.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

ler artefatos do CI (GitHub Actions) ou remover.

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

- **PRONTO (conferido em codigo, teste e CI).** O painel deixou de exibir numero inventado:
  - `src/pages/TestDashboard.tsx:18-26` documenta a substituicao das constantes (754 testes, 78% de cobertura,
    "Pipeline: Sucesso") por dado real; `:63-80` busca `ci-health.json` e campo ausente aparece como
    **"sem dados"** (`percentual()` em `:59-61`), nunca como numero ficticio.
  - O snapshot e gerado por `scripts/ci-health-snapshot.mjs` a partir de `scripts/coverage-baseline.json`,
    `coverage/coverage-summary.json` e `docs/E2E_SMOKE_COVERAGE.md`. O arquivo saiu de `public/` (QA-33):
    `TestDashboard.tsx:12-13` o carrega via `import ?url`, entao ele nao entra no bundle publico.
- **O que faltava e foi corrigido nesta sessao:** o gerador era **manual e sem chamador no CI**
  (`scripts/automation.config.json:1639-1651`), entao o painel exibia cobertura de uma execucao antiga como se
  fosse a atual. O job `qualidade` de `.github/workflows/ci.yml:142` agora regenera o snapshot logo apos o
  ratchet de cobertura, confere com `--check` e publica `ci-health.json` como artefato.
- **Verificado:** `tests/pages/test-dashboard-sem-dados-fixos.test.ts` 4/4; `node scripts/ci-health-snapshot.mjs --check`
  exit 0; `actionlint .github/workflows/ci.yml` exit 0.

