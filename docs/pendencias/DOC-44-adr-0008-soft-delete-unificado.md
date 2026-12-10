# DOC-44 — ADR 0008: soft-delete unificado

- Origem: Tema F — Segurança e governança (SECURITY*, secrets, branch protection, runbooks, ADRs, docs/security) (Documentação funcional)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: G
- Impacto no negocio: exclusão de pedido é definitiva, sem trilha (risco de LGPD e auditoria).

## Estado real conferido

O ADR já foi aceito e aplicado: docs/adr/0008-unified-soft-delete-policy.md:3 diz "Aceita (parcial)" e a seção "Estado de aplicação (2026-12-06)" confirma colunas/trigger/RLS em quotes, product_groups, profiles etc.; orders.deleted_at já existe desde supabase/migrations/20260102_20260102205635_add_soft_delete_support.sql:26-27. As lacunas restantes (trigger em profiles, colunas em tabelas de catálogo) o próprio ADR marca como "não bloqueiam o uso atual" — a premissa do doc de pendência (nada decidido/aplicado) está desatualizada.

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
- FECHADO/RESOLVIDO em 2026-12-10 (triagem automatizada dos itens P2/P3 restantes, verificado por leitura de codigo e grep): O ADR já foi aceito e aplicado: docs/adr/0008-unified-soft-delete-policy.md:3 diz "Aceita (parcial)" e a seção "Estado de aplicação (2026-12-06)" confirma colunas/trigger/RLS em quotes, product_groups, profiles etc.; orders.deleted_at já existe desde supabase/migrations/20260102_20260102205635_add_soft_delete_support.sql:26-27. As lacunas restantes (trigger em profiles, colunas em tabelas de catálogo) o próprio ADR marca como "não bloqueiam o uso atual" — a premissa do doc de pendência (nada decidido/aplicado) está desatualizada.
