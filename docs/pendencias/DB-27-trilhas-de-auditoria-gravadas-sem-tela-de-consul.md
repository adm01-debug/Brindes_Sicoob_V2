# DB-27 — Trilhas de auditoria gravadas sem tela de consulta

- Origem: Auditoria (Banco e migrations)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: M
- Impacto no negocio: a auditoria existe no banco, mas ninguém do negócio consegue consultá-la sem pedir SQL ao desenvolvedor.

## Estado real conferido

As três abas pedidas existem: Convites — commit db803b24c (#752) adiciona bloco 'Ver trilha de auditoria' por convite, lendo sicoob_invitation_events; Consolidação — commit 15ff9a43a (#751) cria src/components/orders/ConsolidationHistoryColumn.tsx com data/autor/observação das consolidações feitas; Segurança — src/pages/admin/AdminSegurancaChavesPage.tsx:47-78 tem abas 'Histórico de auditoria' (McpAuditFeed, violações MCP), 'Concessões FULL' (FullScopeGrantsPanel, escopo total) e 'Auditoria RLS'; mudanças de papel têm tela própria em src/pages/admin/AdminMigracaoPapeisPage.tsx (RoleMigrationPanel).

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): Convites (commit db803b24c #752), Consolidação (commit 15ff9a43a #751, ConsolidationHistoryColumn.tsx) e Segurança (AdminSegurancaChavesPage.tsx abas McpAuditFeed/FullScopeGrantsPanel/RlsAuditPanel + AdminMigracaoPapeisPage.tsx para mudanças de papel) — as 3 abas pedidas existem hoje.
