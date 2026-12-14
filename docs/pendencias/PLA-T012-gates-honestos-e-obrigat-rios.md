# PLA-T012 — Gates honestos e obrigatórios

- Origem: Fase 2 — CI/CD (Plano de encerramento (100 etapas))
- Status auditoria: PARCIAL | Prioridade: P1 | Esforco: P
- Impacto no negocio: um "verde" na CI ainda pode esconder auditoria que não rodou.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

fazer os scripts de auditoria falharem quando houver erro; registrar os checks agregadores como obrigatórios.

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

## Remedição 2026-12-17 (verificação própria)

Gates existem; falta a imunidade a 403 do registry.

- `.github/workflows/lighthouse.yml` e `.github/workflows/bundle-check.yml` existem e usam `cache: 'npm'` (`:45`);
- ambos rodam `npm ci --no-audit --no-fund` (`:48`) **sem retry** — um 403 transitorio do registry ainda derruba o job. Nao implementado aqui porque `\.github/workflows/**` e area de CI (regra 8).

Medicao contra `origin/main` (88742ea9c) nesta data.
