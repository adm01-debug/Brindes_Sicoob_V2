# ADM-27 — Preferências de notificação: WhatsApp e e-mail interno ainda sem canal

- Origem: Notificações e configurações (Admin, BI e IA)
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: M
- Impacto no negocio: DND e resumo diário já funcionam (09/12/2026). Restam só "e-mail" (alerta interno
  sem destino) e "WhatsApp" (sem provedor) — toggles que o usuário liga e nada sai.

## Estado real conferido

PARCIAL: a regra de preferencia existe em `supabase/functions/send-notification/index.ts:52-103` - le `notification_preferences`, remapeia o envio para o fim do DND, empurra para digest quando `digest_enabled`, senao envia agora. Mas:

- **nada chamava a edge** antes da PR #510, entao DND e digest nunca rodaram;
- `email_enabled` nao tem efeito: `send-transactional-email` manda para o **cliente final** (`quotes.client_email`), nao para o usuario interno, entao nao ha canal de e-mail para alerta interno;
- `whatsapp_enabled` e promessa impossivel: `profiles.phone` tem **0 linhas** com telefone em producao e nao ha provider de WhatsApp configurado. O toggle "WhatsApp (Beta)" em `NotificationPreferences.tsx:31` grava uma preferencia que nenhum codigo le;
- ~~`send-digest` não envia resumo nenhum~~ — **RESOLVIDO em 09/12/2026, ver EDG-22**: a função agora chama
  `build_pending_digests()` (migration `20261207170000`, já aplicada em produção) e o worker existente
  (`dispatch-notification-queue/queue-runner.ts`) envia por e-mail. Job `digest-notifications` ativo
  (`cron.job`, `0 8 * * *`, confirmado ao vivo). O resumo diário/semanal agora funciona de ponta a ponta.

Entregue nesta rodada: o elo banco -> edge (PR #510).

NAO IMPLEMENTADO

## O que falta (auditoria)

~~despachantes agendados para DND e resumo~~ — **resolvido em 09/12/2026**: `dispatch-notification-queue`
(cron `20261130210000`, já aplicada) despacha `scheduled_notifications` (DND) e `notification_digests`
(resumo, ver EDG-22) na mesma fila. Falta: canal de e-mail para alerta interno (`email_enabled` hoje não
tem destino — `send-transactional-email` só fala com o cliente final, ver bullet acima) e provedor de
WhatsApp (depende de credencial externa).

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
