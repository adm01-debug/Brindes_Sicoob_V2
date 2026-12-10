# QA-44 — Inventário de runtime expira em 07/11/2026 sem rotina de atualização

- Origem: H. Workflows do GitHub (Testes, CI e infraestrutura)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: nenhum.

## Estado real conferido (09/12/2026)

IMPLEMENTADO. `.github/workflows/inventario-runtime-semanal.yml` (comentário cita "QA-44") roda toda
quarta 09:23 UTC, lê o contrato público da Data API (service role, só leitura) e entrega via PR, nunca
push direto em `main`. Run `48320028904` (09/12/2026) `completed success`.

## O que falta (auditoria)

nada.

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
- FECHADO em 09/12/2026: workflow ativo e com run de sucesso recente, confirmado ao vivo.
