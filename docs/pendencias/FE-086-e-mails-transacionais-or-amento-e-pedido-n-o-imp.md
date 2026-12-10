# FE-086 — E-mails transacionais (orçamento e pedido)

- Origem: 8. Orçamentos (Frontend núcleo)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: nenhum no código; depende só do secret já rastreado em `docs/secrets.md`.

## Estado real conferido (09/12/2026)

IMPLEMENTADO — mesma evidência de EDG-20 (veja aquele doc para o detalhe completo):
`send-transactional-email` dispara nos eventos `quote_sent`, `quote_approved`, `quote_rejected` e
`order_created`/`sicoob_order_status_change`, chamado por `src/hooks/useTransactionalEmail.ts` em
`QuoteConvertToOrder.tsx`, `useQuotes.ts` e `useSicoobApprovals.ts`.

## O que falta (auditoria)

nada de código; ver EDG-20 para o secret pendente de verificação.

## Camadas afetadas

- `supabase/functions/send-transactional-email/`, `src/hooks/useTransactionalEmail.ts`

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- EDG-20

## Criterio de aceite

- ver EDG-20

## Estado final

- NAO INICIADO
- FECHADO em 09/12/2026: duplicata do mesmo gap de EDG-20, já corrigido lá com a evidência completa.
