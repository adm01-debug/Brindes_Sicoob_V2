# EDG-49 — `migration-health-check` sem chamador

- Origem: Saúde / monitoramento (Edge Functions e integrações)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: nenhum direto; vaga ocupada.

## Estado real conferido

MigrationHealthCard.tsx:34 invoca migration-health-check; renderizado em SystemStatusPage.tsx, roteada em src/routes/config/dev.ts.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): src/components/system/MigrationHealthCard.tsx:34 chama `supabase.functions.invoke('migration-health-check')`; o componente é renderizado em src/pages/SystemStatusPage.tsx, que está registrada em src/routes/config/dev.ts. A função deixou de ser órfã.
