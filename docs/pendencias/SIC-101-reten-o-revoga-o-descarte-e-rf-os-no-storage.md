# SIC-101 — Retenção, revogação, descarte e órfãos no Storage

- Origem: 11. Ingestão de documentos (Fluxos Sicoob)
- Status auditoria: NAO_INICIADA | Prioridade: P2 | Esforco: M
- Impacto no negocio: documentos fiscais e de entrega sem regra de guarda; risco legal e de custo.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

regra de retenção com responsável, job de coleta de órfãos e teste de restauração conjunta de metadados e arquivos.

## Andamento (parcial)

A parte "coleta de órfãos" foi entregue em PLA-T074
(`supabase/functions/sicoob-document-orphans` + cron `sicoob-document-orphans`,
`12 5 * * *`): só apaga objeto sem referência em tabela e com mais de 6h.
Retenção formal com responsável, revogação e teste de restauração conjunta de
metadados e arquivos continuam pendentes.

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
