# PLA-T058 — Catálogo mestre somente leitura (prova de ACL na origem)

- Origem: Fase 6 — Governança entre cooperativas, catálogo e verba (Plano de encerramento (100 etapas))
- Status auditoria: PARCIAL | Prioridade: P1 | Esforco: P
- Impacto no negocio: se a trava de código falhar, a chave de serviço permite alterar o catálogo mestre.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

credencial de leitura na origem e prova administrativa da ACL.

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

## Levantamento (2026-12-24)

Depende de decisão de modelo multi-tenant, agrupada com PLA-T024 e DB-35: hoje só **4 tabelas** de `public` têm `cooperativa_id`; `quotes` usa `organization_id`/`seller_id` e `sicoob_orders` não tem nenhum dos dois. `supabase/functions/rls-integration-tests/index.ts` cobre a matriz por papel (seller × admin × SELECT/UPDATE/DELETE × own/other) mas não tem recorte por cooperativa, porque não há substrato para recortar.

Construir o teste de "uma cooperativa não vê a outra" antes de decidir o modelo produziria teste sobre colunas que não existem.

**Aguarda decisão do dono** (agrupada com PLA-T024 + SIC-026 + SIC-061).
