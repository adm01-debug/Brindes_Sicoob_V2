# DB-09 — Trilha de auditoria de ações do orçamento não ligada

- Origem: Orçamentos (Banco e migrations)
- Status auditoria: RESOLVIDO (06/12/2026) | Prioridade: P2 | Esforco: M
- Impacto no negocio: não se sabe se o cliente abriu ou baixou a proposta, nem quem alterou o quê, e falta prova em disputa comercial.

## Estado real conferido

RESOLVIDO em 06/12/2026. Medido antes no banco oficial `cfmzkthhgliqelozlmwu`:
`public.log_quote_action(_quote_id uuid, _action text, _metadata jsonb)` existe, é SECURITY DEFINER com
`search_path=public` e tem EXECUTE para `authenticated`; grava em `public.quote_audit_logs`, que tem RLS
ligada e policy de SELECT para admin ou para o vendedor dono do orçamento. **Zero chamadores** em `src/`
ou `supabase/functions/` (a tabela só aparecia em `src/integrations/supabase/types.ts:7954`), e a aba
"Trilha de Auditoria" existente lê `quote_history` (`src/hooks/useQuoteHistory.ts:60`), que é o log de
alterações de negócio — não o de acessos.

## O que falta (auditoria)

Nada no caminho autenticado. A assinatura pelo **link público** continua sem registro aqui porque ela
roda na edge `quote-approval` sem sessão (`auth.uid()` nulo), e `log_quote_action` grava o autor por
`auth.uid()`; registrar aquele evento exige mudança na função do banco, que é DDL em produção.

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

- RESOLVIDO no caminho autenticado. Escrita: abertura da proposta
  (`src/pages/QuoteViewPage.tsx`), download do PDF e compartilhamento do link de aprovação
  (`src/pages/quote-view/useQuoteViewData.ts`). Leitura: card "Acessos" em
  `src/components/quotes/QuoteAccessLogCard.tsx`, montado na página do orçamento. Dados em
  `src/hooks/useQuoteAccessLog.ts`. Coberto por `tests/hooks/quote/useQuoteAccessLog.test.ts` e
  `tests/hooks/quote/QuoteAccessLogCard.test.tsx`.

## Revisao de 23/12/2026

- **PRONTO.** Conferido no codigo; nada a fazer.
