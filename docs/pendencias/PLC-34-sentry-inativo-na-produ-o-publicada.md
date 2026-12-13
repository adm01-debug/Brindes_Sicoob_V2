# PLC-34 — Sentry inativo na produção publicada

- Origem: D. Observabilidade e segurança de borda (Planos de melhorias e correções)
- Status auditoria: BLOQUEADA_EXTERNA | Prioridade: P2 | Esforco: P
- Impacto no negocio: Sentry captura erro em produção; falta só a regra de alerta (ver QA-61).

## Estado real conferido (09/12/2026)

PARCIAL — confirmado ao vivo com Playwright contra a produção real: o chunk `assets/sentry-*.js`
(`src/lib/sentry.ts`, lazy-load) **carrega de verdade** no navegador, o que só acontece quando
`shouldLoadSentry()` encontra `VITE_SENTRY_DSN` setado no build — confirma que o DSN está configurado em
produção, não ausente. A CSP já libera `*.ingest.sentry.io`/`*.ingest.us.sentry.io` em `connect-src`
(confirmado por `curl -sI` na mesma sessão, ver PLC-39). Nenhum request de ingest disparou nos ~24s do
teste, mas isso é esperado sem erro real para reportar — não prova ausência de configuração.

## O que falta (auditoria)

regras de alerta (Slack/PagerDuty) — mesmo item já rastreado em QA-61, decisão/credencial do dono.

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
- PARCIAL em 09/12/2026: DSN e CSP confirmados ao vivo; falta só regra de alerta (QA-61, dono).

- Status sincronizado com `docs/execucao/lacunas-funcionalidades-2026-10-11/indice-lacunas.csv` (fonte unica): `BLOQUEADA_EXTERNA`, veredito `BLOQUEADA_EXTERNA`.
