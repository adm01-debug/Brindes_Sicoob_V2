# ADM-27 — Preferências de notificação: WhatsApp e e-mail interno ainda sem canal

- Origem: Notificações e configurações (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: M
- Impacto no negocio: DND e resumo diário já funcionam (09/12/2026). Restam só "e-mail" (alerta interno
  sem destino) e "WhatsApp" (sem provedor) — toggles que o usuário liga e nada sai.

## Estado real conferido

PARCIAL: DND e resumo diário funcionam de ponta a ponta (RESOLVIDO em 09/12, ver EDG-22). Novo nesta auditoria: o toggle de WhatsApp morto foi substituído por aviso explícito de indisponibilidade (`NotificationPreferences.tsx:33`, PR #511), e o e-mail passou a ter destino real para notificação agendada (DND) e resumo via Resend (`dispatch-notification-queue/queue-runner.ts:48-66`). Falta: notificação imediata (fora de DND/resumo) ainda só sai por push, nunca por e-mail (`send-notification/index.ts` `sendImmediate`); WhatsApp continua sem provedor — depende de credencial externa.

## O que falta (auditoria)

alerta imediato (fora de DND/resumo) ainda não sai por e-mail, só por push (`send-notification/index.ts:sendImmediate`); WhatsApp continua sem provedor configurado — credencial externa, fora do alcance de código.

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
- PARCIAL em 2026-12-10 (varredura automatizada, verificado adversarialmente): DND e resumo diário já confirmados pelo próprio doc. Novidade: o toggle 'WhatsApp (Beta)' foi removido — src/components/settings/NotificationPreferences.tsx:33 hoje mostra um aviso fixo ('Canal ainda não disponível: sua conta não tem número cadastrado e o envio não existe') em vez de oferecer um toggle morto (fix ADM-27, #511). E-mail ganhou destino real nos caminhos agendado/resumo: supabase/functions/dispatch-notification-queue/queue-runner.ts:48-66 chama enviarEmailNotificacoes (Resend) para o e-mail do próprio usuário quando canaisHabilitados() inclui 'email' (notification-channels.ts:25). Mas o caminho imediato (fora de DND/resumo) ainda só dispara Web Push: supabase/functions/send-notification/index.ts:134-199 (sendImmediate) não chama nenhum envio de e-mail. WhatsApp continua sem provedor configurado — credencial externa.

- Status sincronizado com `docs/execucao/lacunas-funcionalidades-2026-10-11/indice-lacunas.csv` (fonte unica): `RESOLVIDO`, veredito `RESOLVIDO`.
