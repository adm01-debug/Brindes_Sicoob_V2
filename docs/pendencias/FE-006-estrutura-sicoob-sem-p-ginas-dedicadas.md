# FE-006 — "Estrutura SICOOB" sem páginas dedicadas

- Origem: 1. Rotas e navegação (Frontend núcleo)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: o admin clica em "Postos de Atendimento" e cai em "Cooperativas".

## Estado real conferido

As 5 abas de 'Estrutura SICOOB' (Centrais, Singulares, Postos de Atendimento, Estrutura legada, Parceiros/Cooperativas) têm páginas dedicadas e distintas, registradas em src/routes/config/admin.ts:49-68 (AdminCentraisPage, AdminSingularesPage, AdminPAsPage, AdminEstruturaLegadaPage, AdminCooperativasPage). Nenhuma delas redireciona para SicoobManagementPage.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): src/routes/config/admin.ts:49-68 registra /admin/centrais → AdminCentraisPage, /admin/singulares → AdminSingularesPage, /admin/pas → AdminPAsPage, /admin/estrutura-legada → AdminEstruturaLegadaPage e /admin/cooperativas → AdminCooperativasPage, cinco componentes distintos (confirmado por 'wc -l': 275/342/281/208/462 linhas cada, com CRUD próprio em AdminPAsPage.tsx, não é a mesma SicoobManagementPage). 'Postos de Atendimento' não cai mais em 'Cooperativas'.
