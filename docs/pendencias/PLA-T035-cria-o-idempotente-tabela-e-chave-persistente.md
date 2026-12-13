# PLA-T035 — Criação idempotente: tabela e chave persistente

- Origem: Fase 4 — Orçamentos (Plano de encerramento (100 etapas))
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: P
- Impacto no negocio: queda de rede no momento de salvar pode gerar orçamento duplicado.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

INSERT só via RPC (`SECURITY DEFINER`), chave persistida entre remontagens e contrato recuperável para edição.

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

- Status sincronizado com `docs/execucao/lacunas-funcionalidades-2026-10-11/indice-lacunas.csv` (fonte unica): `RESOLVIDO`, veredito `RESOLVIDO`.
