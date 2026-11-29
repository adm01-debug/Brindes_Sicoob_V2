# ADM-13 — Matriz RBAC exibida em "Auditoria RBAC" diverge das rotas reais

- Origem: Painel admin, navegação e rotas (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: a auditoria de acesso mostra um retrato falso do que cada papel acessa.

## Estado real conferido

RESOLVIDO: As 5 rotas admin sem entrada na matriz foram adicionadas (`src/lib/rbac/route-matrix.ts:91-95`) e `tests/sicoob/rbac-routes-integrity.test.ts` passou a reprovar qualquer rota sem linha correspondente. PR #504.

NAO IMPLEMENTADO

## O que falta (auditoria)

gerar a matriz a partir de `routes/config`.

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
