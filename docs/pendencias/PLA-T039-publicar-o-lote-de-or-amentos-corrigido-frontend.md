# PLA-T039 — Publicar o lote de orçamentos corrigido (frontend correspondente)

- Origem: Fase 4 — Orçamentos (Plano de encerramento (100 etapas))
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: P
- Impacto no negocio: banco novo com tela antiga, ou o contrário, quebra a jornada de orçamento.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

amarrar o deploy do frontend ao SHA e registrar no manifesto (T001).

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

- ENTREGUE (02/12/2026). O plugin `sicoob-identidade-do-build` em
  `vite.config.ts` grava a identidade resolvida por
  `scripts/release/build-version.mjs` em dois pontos do bundle, ambos
  checaveis de fora com um GET: `dist/version.json` (servido em
  `/version.json`) e as metas `build-sha`, `build-ref` e `build-time` no
  `index.html`.
- Ordem de confiabilidade do SHA: `VERCEL_GIT_COMMIT_SHA` (publicador oficial)
  -> `GITHUB_SHA` -> `git rev-parse HEAD` -> `desconhecido`. O campo `origem`
  faz parte do resultado de proposito: `desconhecido` num artefato publicado e
  sinal de build fora do fluxo oficial.
- Verificado: `npm run build` exit 0, `dist/version.json` com sha `92b6b59f4` e
  as tres metas presentes em `dist/index.html`.
- Nenhum codigo de `src/` referencia constante de build, entao a suite do
  Vitest nao precisou de `define` novo.
