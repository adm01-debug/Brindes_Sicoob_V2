# PLC-59 — Rascunho automático do orçamento sem controle entre abas e sem limpeza no logout

- Origem: G. Lacunas de produto Sicoob registradas nas revisões de 24/09, 27/09 e 28/09 que seguem abertas (Planos de melhorias e correções)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: em computador compartilhado, rascunhos com dados de cliente ficam no navegador, e duas abas podem sobrescrever uma à outra.

## Estado real conferido

RESOLVIDO em 14/12/2026. Concorrência entre abas detectada por `storage` (`src/hooks/useAutoSave.ts:251`) com bloqueio de gravação e mensagem explícita (`:181-193`, `:247`); a limpeza no logout existe em `clearSensitiveBrowserData()` (`src/lib/auth/sensitive-browser-data.ts:59`), chamada por `src/contexts/AuthContext.tsx:149`.

## O que falta (auditoria)

nada — a lacuna foi fechada na #1026.

## Camadas afetadas

- `src/hooks/useAutoSave.ts`
- `src/lib/auth/sensitive-browser-data.ts`
- `src/contexts/AuthContext.tsx`

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- Somente navegador. Nenhum dado sensível novo; pelo contrário, o logout passa a apagar o rascunho local.

## Dependencias

- Nenhuma.

## Criterio de aceite

- Nenhuma chave `autosave_` sobrevive ao logout — conferido em `sensitive-browser-data.ts:59` (varredura de prefixos) e `AuthContext.tsx:149`.

## Estado final

- RESOLVIDO (#1026, `621dffe86`).
