# PLC-49 — Páginas administrativas prontas e não roteadas

- Origem: F. Funcionalidades órfãs, stubs e decisões de escopo (Planos de melhorias e correções)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: a trilha de auditoria administrativa construída não pode ser consultada pela interface.

## Estado real conferido

A trilha de auditoria administrativa (/admin/auditoria e as subrotas evidencias/enterprise) está roteada em src/routes/config/admin.ts e protegida por AdminRoute, que exige papel admin e MFA (enrollment obrigatório ou challenge em aal1). A interface já permite consultar a auditoria.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): src/routes/config/admin.ts:113-135 roteia /admin/auditoria (AdminAuditPage), /admin/auditoria/evidencias (AuditEvidenceDashboard) e /admin/auditoria/enterprise (AuditEnterprisePage). Em src/App.tsx:140-144, `adminRoutes` é renderizado dentro de `<Route element={<AdminRoute />}>`. src/components/layout/AdminRoute.tsx:65-103 confirma a guarda de MFA: exibe dialog de enrollment obrigatório quando falta MFA e exige challenge quando a sessão está em aal1.
