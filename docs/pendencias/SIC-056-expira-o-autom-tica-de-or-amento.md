# SIC-056 — Expiração automática de orçamento

- Origem: 6. Orçamento e versionamento (Fluxos Sicoob)
- Status auditoria: NAO_INICIADA | Prioridade: P3 | Esforco: P
- Impacto no negocio: orçamentos vencidos continuam aprováveis e convertíveis.

## Estado real conferido

IMPLEMENTADO na main (PR #1182, migration 20261222203000), ainda NAO aplicado no banco de producao.

## O que falta (auditoria)

- Aplicar a migration em producao pelo dispatch `apply-sicoob-migrations` (entrou no allowlist nesta entrega).
- Sem o dispatch o cron `expirar-orcamentos` nao existe e nada marca orcamento vencido.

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

- `expirar_orcamentos_vencidos()` + cron `expirar-orcamentos` 05:10.
- `guard_quote_governance_write` recriado a partir da PLC-43 (20261221150000) somando apenas o bloqueio
  de aprovacao de orcamento vencido — diffs conferidos linha a linha contra o corpo vigente.
- Pendente: dispatch em producao.
