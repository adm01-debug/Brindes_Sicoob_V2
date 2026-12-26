# PLA-T020 — Operação observável da CI

- Origem: Fase 2 — CI/CD (Plano de encerramento (100 etapas))
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: P
- Impacto no negocio: falhas na `main` passam dias sem ninguém ver.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

canal de alerta aprovado, runbook de rerun e reversão, e limpeza de templates e relatórios.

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

## Remédido em 2026-12-24 — canal, runbook e limpeza medidos

O "NAO IMPLEMENTADO" estava desatualizado nos três pontos da ficha.

| Pendência | Evidência |
|---|---|
| canal de alerta aprovado | `.github/workflows/notificar-falha.yml` (job reutilizável, `workflow_call`) é chamado por **15 workflows**; `scripts/ci/falha-rotina.mjs:71-86` abre **uma issue por (workflow, motivo)** com a label `rotina-vermelha`, comenta em vez de duplicar e fecha sozinha quando a rotina volta verde. Consulta à API: 0 issues `rotina-vermelha` abertas = CI verde agora. |
| runbook de rerun e reversão | `docs/RUNBOOK.md`, seção "↩️ Rollback" (`:212-224`): três camadas independentes — front (promover deployment anterior na Vercel), edge (republicar por `deploy-sicoob-functions.yml` a partir do commit bom) e banco (migration mesclada é imutável; reverter = nova migration). Traz até a ordem correta quando o incidente pega front + edge. |
| limpeza de templates e relatórios | `ci-health.json` **não é órfão**: é entrada versionada do painel `/admin/saude-testes` e é regerado + conferido a cada run (`ci.yml:234-248`, `node scripts/ci-health-snapshot.mjs --check`). `.github/ISSUE_TEMPLATE/` tem só os três templates em uso (`bug_report.yml`, `feature_request.yml`, `config.yml`). |

**Não verificado aqui:** o "canal aprovado" no sentido de decisão sua sobre *onde* o alerta deve
chegar (e-mail, Slack, Teams). Hoje o destino é a issue do GitHub. Se quiser outro destino, é
decisão de negócio e vai em outro item — a mecânica já está pronta para receber o canal.
