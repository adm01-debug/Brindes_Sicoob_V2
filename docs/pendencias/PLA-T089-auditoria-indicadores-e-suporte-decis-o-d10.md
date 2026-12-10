# PLA-T089 — Auditoria, indicadores e suporte (decisão D10)

- Origem: Fase 9 — Logística, campanha e financeiro (Plano de encerramento (100 etapas))
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: M
- Impacto no negocio: a diretoria não tem painel confiável de verba e acessos.

## Estado real conferido

v_full_scope_grants ligado a FullScopeGrantsPanel.tsx em /admin (PR #749, 06/12); AuditEvidenceDashboard já não é órfão (X02); SLOs de performance (LCP/INP/CLS/TTFB) agora medidos de verdade a partir de telemetry_events e expostos em Admin → Telemetria (useServiceLevels.ts, docs/SLO.md atualizado 07/12, PR #740/DOC-33). Os três gaps nomeados na auditoria anterior (v_full_scope_grants sem consumidor, AuditEvidenceDashboard órfão, SLO.md sem medição) estão fechados.

## O que falta (auditoria)

nada quanto ao pedido original (ligar views a painel + medir SLOs). Uptime/error-budget de disponibilidade segue sem número real (o próprio docs/SLO.md admite isso), mas é lacuna separada (DOC-33) fora do escopo deste item.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): Os 3 furos específicos listados na auditoria anterior já foram fechados: (1) v_full_scope_grants agora tem consumidor em src/components/admin/security/keys/audit/FullScopeGrantsPanel.tsx (PR #749, 06/12), dentro de /admin (painel autorizado); (2) AuditEvidenceDashboard deixou de ser órfão (X02, ver abaixo); (3) docs/SLO.md (commit 2026-12-07, PR #740 DOC-33) mostra SLOs de performance agora medidos de verdade via telemetry_events, com painel em Admin → Telemetria (useServiceLevels.ts). sicoob_budget_audit já estava em /gestor/auditoria (GestorAuditPage.tsx).
