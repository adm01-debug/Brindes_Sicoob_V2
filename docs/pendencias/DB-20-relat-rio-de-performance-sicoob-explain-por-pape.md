# DB-20 — Relatório de performance Sicoob (EXPLAIN por papel)

- Origem: Verba/Sicoob (Banco e migrations)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: não existe relatório de desempenho por perfil Sicoob, embora a tabela sugira que sim.

## Estado real conferido

Migration supabase/migrations/20261203030000_db20_performance_report_real_explain.sql substitui a função generate_sicoob_performance_report, que era stub (gravava total_time_ms=0), por uma versão que roda EXPLAIN (FORMAT JSON) real por papel/tabela. A tela existe em src/components/admin/connections/PerformanceReportPanel.tsx:76-77 (chama a RPC passando _role_name=role), montada em src/pages/admin/AdminPerformancePage.tsx:274.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): Migration 20261203030000_db20_performance_report_real_explain.sql (nome cita DB-20) substitui a função stub generate_sicoob_performance_report por EXPLAIN real; src/components/admin/connections/PerformanceReportPanel.tsx:76-77 chama a RPC com _role_name, montada em AdminPerformancePage.tsx:274.
