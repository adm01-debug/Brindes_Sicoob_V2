# PLA-T042 — Formato, retenção e concorrência entre abas

- Origem: Fase 5 — Rascunhos e notificações (Plano de encerramento (100 etapas))
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: duas abas abertas sobrescrevem o trabalho uma da outra em silêncio.

## Estado real conferido

RESOLVIDO em 14/12/2026 em `src/hooks/useAutoSave.ts`: envelope versionado com `savedAt`, retenção de 30 dias (`:6`, `:129`), leitura que recusa versão futura e remove o vencido/ilegível (`lerRascunho` `:132-144`, `removerRascunho` `:146-151`) e guarda de concorrência entre abas pelo evento `storage` (`:31`, `:251`) com a mensagem `CONCURRENT_DRAFT_MESSAGE` (`:181`, `:193`, `:247`).

## O que falta (auditoria)

nada — a lacuna foi fechada na #1026, com teste.

## Camadas afetadas

- `src/hooks/useAutoSave.ts`
- `tests/hooks/useAutoSave.test.tsx`

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- Somente navegador (localStorage por escopo de usuário). Sem migration, sem API.

## Dependencias

- Nenhuma.

## Criterio de aceite

- `npx vitest run tests/hooks/useAutoSave.test.tsx` → 15/15, incluindo "recusa rascunho de versão mais nova sem apagá-lo" e a remoção do vencido do `localStorage`.

## Estado final

- RESOLVIDO (#1026, `621dffe86`).
