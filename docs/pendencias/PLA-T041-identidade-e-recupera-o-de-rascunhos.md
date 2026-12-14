# PLA-T041 — Identidade e recuperação de rascunhos

- Origem: Fase 5 — Rascunhos e notificações (Plano de encerramento (100 etapas))
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: o vendedor perde rascunho ao fechar a aba ou vê rascunho de outra unidade.

## Estado real conferido

RESOLVIDO em 14/12/2026. A chave do rascunho é escopada por ator + unidade: `buildQuoteDraftScope(userId, cooperativaId, paId)` em `src/lib/quotes/quote-draft-scope.ts:1`, usada em `src/hooks/useQuoteBuilderState.ts:1115`. Cada orçamento/novo-rascunho tem chave própria (`sessionStorage` `quote-new-draft:<scopeId>` em `src/components/quotes/QuoteAutoSave.tsx:55,88`) e a retomada é avisada ao usuário em `src/pages/QuoteBuilderPage.tsx:61`.

## O que falta (auditoria)

nada — a lacuna foi fechada na #1026.

## Camadas afetadas

- `src/lib/quotes/quote-draft-scope.ts`
- `src/hooks/useQuoteBuilderState.ts`
- `src/components/quotes/QuoteAutoSave.tsx`
- `src/pages/QuoteBuilderPage.tsx`

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- Somente navegador: dois usuários/unidades no mesmo computador deixam de compartilhar rascunho. Sem migration, sem API.

## Dependencias

- Nenhuma.

## Criterio de aceite

- Rascunho criado pelo usuário A/PA X não aparece para o usuário B/PA Y — conferido por leitura de código (`quote-draft-scope.ts:1`).

## Estado final

- RESOLVIDO (#1026, `621dffe86`).
