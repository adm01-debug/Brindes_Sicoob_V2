# SIC-003 — Rotas /admin/singulares, /admin/pas e /admin/cooperativas não selecionam a aba

- Origem: 1. Cadastro de cooperativa/organização e hierarquia Central→Singular→PA (Fluxos Sicoob)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: atalhos e links levam o operador à tela errada.

## Estado real conferido

As rotas /admin/singulares, /admin/pas e /admin/cooperativas não dependem mais de seleção de aba: cada uma é uma página dedicada (AdminSingularesPage.tsx, AdminPAsPage.tsx, AdminCooperativasPage.tsx) que carrega direto a tela certa. O atalho leva à tela certa.

## O que falta (auditoria)

nada quanto ao sintoma original. Resíduo não pedido: CooperativasTab.tsx e PAsTab.tsx em /admin/sicoob ainda duplicam CRUD de cooperativas/postos_atendimento fora dessas rotas.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): O problema original (rota não leva à aba certa) foi contornado: /admin/singulares, /admin/pas e /admin/cooperativas deixaram de ser abas dentro de uma página só e passaram a ser páginas próprias e completas (src/routes/config/admin.ts:53-67 → AdminSingularesPage.tsx, AdminPAsPage.tsx, AdminCooperativasPage.tsx), cada uma renderizando direto a tela certa sem depender de seleção de aba. O operador que clica no link do menu (SidebarReorganized.tsx:303-307) cai na tela correta. Existe uma UI paralela (CooperativasTab.tsx e PAsTab.tsx dentro de /admin/sicoob) que mexe nas mesmas tabelas, mas isso não reproduz o sintoma original (tela errada) — é duplicação de UI, não o bug relatado.
