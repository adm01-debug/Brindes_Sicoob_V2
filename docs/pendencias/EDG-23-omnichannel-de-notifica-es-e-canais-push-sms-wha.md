# EDG-23 — Omnichannel de notificações e canais push/SMS/WhatsApp

- Origem: E-mail / notificação (Edge Functions e integrações)
- Status auditoria: NAO_INICIADA | Prioridade: P2 | Esforco: G
- Impacto no negocio: avisos ficam restritos ao sino do portal; nada chega por celular ou WhatsApp.

## Estado real conferido

PARCIALMENTE ENTREGUE por trabalho anterior; o furo era o SMS.

| Peça | Onde | Situação |
|---|---|---|
| Despachante da fila | `dispatch-notification-queue` (edge) | já existia |
| E-mail (Resend) | `notification-email.ts` | já existia |
| WhatsApp (porta única do Zapp) | `notification-whatsapp.ts` | já existia |
| Web Push | `send-notification` + `push_subscriptions` | já existia |
| Sino do portal | `workspace_notifications` | já existia |
| **SMS (Twilio)** | — | **faltava** |
| Kill switch por canal | `notification_channels` + `_shared/notification-channel-catalog.ts` | já existia |

O catálogo de canais proibia `is_active` para SMS (`notification_channels_so_com_entrega_check`),
porque não havia entrega: ligar o canal geraria "ativo" sem nada sair.

## O que foi entregue

1. **`supabase/functions/dispatch-notification-queue/notification-sms.ts`** — adaptador Twilio
   Messaging (API REST, sem SDK nova):
   - `normalizarTelefone` — exige E.164 (`+5511…`); número sem DDI é recusado em vez de adivinhado.
   - `montarTextoSms` — texto sem HTML, cortado em 160 caracteres, com rodapé `+N no portal`
     quando há mais de uma notificação na fila.
   - Aceita tanto número (`From`) quanto Messaging Service SID (`MG…` →
     `MessagingServiceSid`).
   - `I-Twilio-Idempotency-Token` derivado da chave da fila: o reenvio da fila não gera SMS
     cobrado em dobro.
   - `queued`/`sent` contam como entregue; `failed`/`undelivered` viram `error` na fila.
   - Sem as três variáveis (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_SMS_FROM`) o canal
     devolve `skipped` — nunca erro.
2. **`queue-runner.ts`** — SMS entra no `entregar` com as mesmas regras dos outros canais
   intrusivos: respeita Não Perturbe, respeita o kill switch do catálogo, e só sai quando o
   colaborador liga `sms_enabled` (desligado por padrão, porque custa por mensagem).
   Telefone em ordem de preferência: `notification_preferences.phone_number` → `profiles.phone`.
3. **`index.ts`** — `buscarTelefoneSms` e as três variáveis de segredo vindas de
   `Deno.env` (segredo só na edge, nunca no banco).
4. **`notification-channels.ts`** — `sms` no tipo e no `canaisHabilitados`.
5. **`supabase/migrations/20261231150000_edg23_canal_sms_liberado.sql`** — SMS sai da lista
   "só desligado", e as três linhas de canal com entrega são semeadas (`email` ativo, `push`
   ativo, `sms` desligado).

Nenhuma funcionalidade construída dependendo do Bitrix24.

## Criterio de aceite

- [x] Despachante de `scheduled_notifications` — já existia (`dispatch_notification_queue`).
- [x] Adaptadores de canal com segredos próprios — e-mail/Resend, WhatsApp/Zapp, SMS/Twilio, cada
      um lendo a sua credencial de `Deno.env`.
- [x] Emissores ligados a `send-notification` — `enqueue_notification_push` (ADM-22) já enfileira.
- [x] Kill switch por canal sem quebrar os existentes — linha ausente segue "canal ativo".

## Verificação

- `deno test --no-check --allow-net supabase/functions/dispatch-notification-queue/` — **30 testes
  passando**, incluindo os 7 novos do SMS e os 23 que já existiam (nenhuma regressão de e-mail,
  WhatsApp, DND ou digest).
- `node scripts/check-migration-safety.mjs` — 21 migrations, nenhum achado.
- `node scripts/check-sql-dialect.mjs` — 21 migrations, nenhum achado.
- NÃO VERIFICADO: nenhuma mensagem real foi enviada (não há credencial Twilio neste ambiente);
  a edge não foi redeployada; a migration não foi aplicada.

## Estado final

- PRONTO (migration pendente de aplicação; SMS depende de credencial Twilio para sair de verdade)
