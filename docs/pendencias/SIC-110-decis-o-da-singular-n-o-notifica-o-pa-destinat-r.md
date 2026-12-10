# SIC-110 — Decisão da Singular não notifica o PA; destinatários sem filtro de ativo

- Origem: 12. Notificações (Fluxos Sicoob)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: o PA não fica sabendo que o orçamento foi aprovado ou recusado; usuários desligados continuam recebendo.

## Estado real conferido

RESOLVIDO - migration 20261123090000_notify_singular_quote_decision.sql cria a função notify_singular_quote_decision() e o trigger trg_notify_singular_quote_decision (AFTER UPDATE OF status em public.quotes), que insere em workspace_notifications ao vendedor/PA (NEW.seller_id) quando o status muda para approved_singular ou rejected_singular (linhas 20-60). O filtro de destinatário exige p.is_active IS TRUE AND p.deleted_at IS NULL (linhas 58-60).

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): RESOLVIDO. supabase/migrations/20261123090000_notify_singular_quote_decision.sql cria a função notify_singular_quote_decision() e o trigger trg_notify_singular_quote_decision (AFTER UPDATE OF status ON public.quotes, linhas 66-70), que insere em public.workspace_notifications para o vendedor/PA (NEW.seller_id) quando o status muda para approved_singular ou rejected_singular (linhas 20-60). O filtro de destinatário exige p.is_active IS TRUE AND p.deleted_at IS NULL (linhas 58-60) — cobre exatamente os dois gaps da ficha (avisar o PA da decisão e filtrar destinatários ativos/vigentes). Migration datada de 2026-11-23, três dias depois da redação da ficha (2026-11-20).
