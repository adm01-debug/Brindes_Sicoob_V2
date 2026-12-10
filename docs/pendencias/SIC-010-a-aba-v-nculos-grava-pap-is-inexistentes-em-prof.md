# SIC-010 — A aba "Vínculos" grava papéis em `user_roles`

- Origem: 2. Usuários e papéis (Fluxos Sicoob)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: nenhum.

## Estado real conferido (09/12/2026)

IMPLEMENTADO. `src/services/sicoob/userService.ts` tem comentário próprio citando "SIC-010":
`profiles.role` não é mais escrito pela tela (triggers `prevent_profile_role_change`/
`prevent_role_self_update` recusariam). `buildProfileUpdates` só grava `cooperativa_id`/`pa_id`/
`approval_threshold`; `syncUserRole` escreve o papel em `user_roles` (upsert + limpeza dos antigos),
mapeado por `APP_ROLE_BY_UI_ROLE` — só papéis válidos (`gerente_pa`, `comprador_pac`, `gestor_compras`,
`comprador_singular`, `vendedor`) chegam a essa tabela.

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
- FECHADO em 09/12/2026: fix já em `main`, ficha não refletia.
