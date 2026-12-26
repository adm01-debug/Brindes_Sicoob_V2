# FE-173 — Navegação mobile sem as áreas Sicoob

- Origem: 17. Layout, PWA, atalhos e onboarding (Frontend núcleo)
- Status auditoria: RESOLVIDO — conferido no codigo | Prioridade: P3 | Esforco: P
- Impacto no negocio: o gerente de PA no celular precisa abrir o menu lateral para chegar ao que usa todo dia.

## Estado real conferido

**RESOLVIDO.** A barra mobile e por papel: `src/components/mobile/SmartMobileNav.tsx:7` importa
`sicoobShortcutsForRoles` de `@/lib/navigation/mobile-nav-roles`, e `:46-66` monta os atalhos a partir de
`useAuth().roles` (so depois de `rolesLoaded`, para nao piscar item errado). O gerente de PA chega ao que usa
todo dia sem abrir o menu lateral.

## O que falta (auditoria)

itens da barra por papel.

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
