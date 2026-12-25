# QA-11 — Gate E2E praticamente nunca verde: 2 sucessos em 677 execuções

- Origem: B. E2E (Playwright) (Testes, CI e infraestrutura)
- Status auditoria: RESOLVIDO | Prioridade: P0 | Esforco: M
- Impacto no negocio: o único teste de navegador de ponta a ponta não protege nenhuma publicação.

## Estado real conferido

**MEDIDO EM 23/12.** `gh run list --workflow=e2e.yml --limit 60` em 23/12: **38 success, 0 failure, 4 cancelled** (18 em andamento). O check `e2e` esta entre os **14 contextos obrigatorios** da protecao da `main`. Os "2 sucessos em 677" eram execucoes anteriores a estabilizacao.

## O que falta

estabilizar até ter execução verde reprodutível no HEAD e torná-lo obrigatório (QA-56).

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

- FECHADO em 2026-11-29 com dados do GitHub Actions: `gh run list --workflow=e2e.yml --limit 100` retorna **90 `success`, 8 `cancelled`, 0 `failure`** (os `cancelled` sao runs substituidos por push novo na mesma branch). As 12 execucoes mais recentes estao todas verdes, incluindo as 3 PRs de BI deste dia. O check `e2e` **e obrigatorio** na protecao da `main` (`GET /branches/main/protection` lista `"e2e"` entre os 10 contextos required, `strict: true`). Os "2 sucessos em 677" do relatorio original eram execucoes anteriores a estabilizacao. Nenhuma acao pendente.
