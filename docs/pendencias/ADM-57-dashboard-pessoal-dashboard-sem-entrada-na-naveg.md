# ADM-57 — Dashboard pessoal (`/dashboard`) sem entrada na navegação

- Origem: Dashboard pessoal (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: o painel com orçamentos recentes, pedidos pendentes, clientes e datas comemorativas existe, mas ninguém chega até ele.

## Estado real conferido

SidebarReorganized.tsx:90 adiciona o item 'Meu painel' apontando para /dashboard no primeiro grupo do menu, sem restrição de papel. PR #542 (29/11/2026) fechou exatamente esse gap.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): src/components/layout/SidebarReorganized.tsx:90 tem { icon: LayoutDashboard, label: 'Meu painel', href: '/dashboard' } no grupo 'Portal SICOOB', sem allowedRoles (visível a todo autenticado). git log -S"Meu painel" mostra commit ae7ff26 (29/11/2026, PR #542) 'feat: entrada Meu painel no menu e veredito do alerta sazonal (ADM-57, ADM-35) — ADM-57: a rota /dashboard nunca teve item de menu. Adiciona Meu painel...'.
