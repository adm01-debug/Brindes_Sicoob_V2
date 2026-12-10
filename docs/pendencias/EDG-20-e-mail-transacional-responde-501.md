# EDG-20 — E-mail transacional

- Origem: E-mail / notificação (Edge Functions e integrações)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: nenhum, se `RESEND_API_KEY`/`NOTIFICATION_FROM_EMAIL` estiverem configurados em
  produção (ver `docs/secrets.md` — status "não verificada", não é um gap de código).

## Estado real conferido (09/12/2026)

IMPLEMENTADO. O título original ("responde 501") está desatualizado: `send-transactional-email/index.ts`
é uma implementação completa — 6 eventos (`quote_sent`, `quote_approved`, `quote_rejected`,
`order_created`, `sicoob_order_status_change`, `sicoob_order_approval_request`), transporte via Resend
(`deliver.ts`), rate limit por `check_rate_limit` (3/hora por evento+referência+transição), hardening
contra destinatário arbitrário (#411). Chamado de verdade por `src/hooks/useTransactionalEmail.ts`, usado
em `QuoteConvertToOrder.tsx`, `useQuotes.ts`, `useSicoobApprovals.ts` e `QuoteBitrixSync.ts`, e também pelo
worker `process-queue`. Sem o secret configurado, degrada para `503 email_not_configured` (comportamento
intencional, não exceção) — não é mais o 501 que deu nome a este item.

## O que falta (auditoria)

confirmar em produção que `RESEND_API_KEY` e `NOTIFICATION_FROM_EMAIL` estão configurados (já rastreado em
`docs/secrets.md`); nada de código.

## Camadas afetadas

- `supabase/functions/send-transactional-email/`, `src/hooks/useTransactionalEmail.ts`

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- Nenhum no código; produção depende do secret já rastreado em `docs/secrets.md`.

## Dependencias

- Nenhuma de código.

## Criterio de aceite

- `docs/secrets.md` deixar de marcar `RESEND_API_KEY`/`NOTIFICATION_FROM_EMAIL` como "não verificada".

## Estado final

- NAO INICIADO
- FECHADO em 09/12/2026: feature implementada e integrada ponta a ponta. Único resíduo é a verificação de
  secret em produção, já rastreada em `docs/secrets.md` — não é trabalho de código pendente.
