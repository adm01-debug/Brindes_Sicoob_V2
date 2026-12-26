# ADM-13 — Matriz RBAC exibida em "Auditoria RBAC" diverge das rotas reais

- Origem: Painel admin, navegação e rotas (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: a auditoria de acesso mostra um retrato falso do que cada papel acessa.

## Estado real conferido

**RESOLVIDO.** As 5 rotas admin que existiam no roteador e ficavam fora da matriz foram adicionadas em
`src/lib/rbac/route-matrix.ts:91-95`, cada uma com `guard`, `role` e `mfaAal2` explícitos. E
`tests/sicoob/rbac-routes-integrity.test.ts` passou a reprovar **qualquer** rota sem linha correspondente — a
divergência não pode voltar sem deixar a CI vermelha. Entrega original na PR #504.

## O que falta (auditoria)

Nada. Nada pendente. A divergência entre o que a tela de auditoria mostra e o roteador real está fechada por teste.

## Camadas afetadas

- src/lib/rbac/route-matrix.ts:91-95, tests/sicoob/rbac-routes-integrity.test.ts

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- 

## Estado final

- RESOLVIDO
