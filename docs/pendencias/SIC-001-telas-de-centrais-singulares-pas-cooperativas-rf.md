# SIC-001 — Telas de Centrais/Singulares/PAs/Cooperativas órfãs

- Origem: 1. Cadastro de cooperativa/organização e hierarquia Central→Singular→PA (Fluxos Sicoob)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: a Promo não consegue cadastrar uma nova Central pelo sistema, só via banco.

## Estado real conferido

As quatro telas (Centrais, Singulares, PAs, Cooperativas parceiras) têm rota própria em src/routes/config/admin.ts e item correspondente no menu em SidebarReorganized.tsx:303-307. AdminCentraisPage.tsx, AdminSingularesPage.tsx e AdminPAsPage.tsx fazem CRUD completo das tabelas sicoob_centrais, cooperativas e postos_atendimento. A Promo já cadastra uma Central pela própria tela, sem precisar de SQL manual.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): As quatro rotas existem em src/routes/config/admin.ts:50-67 (/admin/centrais→AdminCentraisPage, /admin/singulares→AdminSingularesPage, /admin/pas→AdminPAsPage, /admin/cooperativas→AdminCooperativasPage) e têm links no menu em src/components/layout/SidebarReorganized.tsx:303-307 ('Centrais', 'Singulares', 'Postos de Atendimento', 'Parceiros'). AdminCentraisPage.tsx faz CRUD completo de sicoob_centrais (select/insert/update/delete, linhas 39-60+). A decisão entre ligar/remover foi tomada: ligar.
