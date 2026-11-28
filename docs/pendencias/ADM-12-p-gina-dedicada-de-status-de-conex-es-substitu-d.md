# ADM-12 — Página dedicada de status de conexões substituída

- Origem: Painel admin, navegação e rotas (Admin, BI e IA)
- Status auditoria: ORFA | Prioridade: P3 | Esforco: P
- Impacto no negocio: baixo, porque o hub de Conexões cobre o assunto.

## Estado real conferido

RESOLVIDO POR REMOCAO

O hub `src/pages/admin/AdminConexoesPage.tsx` (rotas `/admin/conexoes` em
`src/routes/config/dev.ts:28,32`) ja cobre os dois pontos do `StatusPage`:

- status por conexao vem de `external_connections.status` em
  `src/components/admin/connections/ConnectionsOverviewTable.tsx:133,434`;
- o log de sincronizacao vem de `ExternalConnectionsSyncLogPanel`, que o hub
  monta em `AdminConexoesPage.tsx:222`.

`AdminConexoesStatusPage.tsx` foi removido (344 linhas). Os equivalentes
preservam toda a informacao.

## O que falta (auditoria)

decidir entre religar ou remover.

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
