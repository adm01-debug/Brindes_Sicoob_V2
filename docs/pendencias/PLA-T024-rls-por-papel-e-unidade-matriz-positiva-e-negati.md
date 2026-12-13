# PLA-T024 — RLS por papel e unidade (matriz positiva e negativa)

- Origem: Fase 3 — Banco e Edge (Plano de encerramento (100 etapas))
- Status auditoria: BLOQUEADA_DECISAO | Prioridade: P1 | Esforco: M
- Impacto no negocio: não há prova, no ambiente real, de que uma cooperativa não lê pedidos ou verbas de outra.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

matriz tabela × ação × papel com positivos e negativos contra o banco real, incluindo ator inativo e sessão revogada.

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

## Estado real conferido em 2026-12-12 (producao)

- **BLOQUEADA_DECISAO**
- Medido em producao (12/12/2026): a matriz real por papel ja existe em `supabase/functions/rls-integration-tests/index.ts` (seller x admin x SELECT/UPDATE/DELETE x own/other, com `expected: allow/deny`). O recorte por cooperativa/unidade nao tem substrato: apenas 4 tabelas de `public` possuem `cooperativa_id`; `quotes` tem `organization_id` e `seller_id`, e `sicoob_orders` nao tem nenhum dos dois. Fecha junto com a decisao de modelo multi-tenant de DB-35.
