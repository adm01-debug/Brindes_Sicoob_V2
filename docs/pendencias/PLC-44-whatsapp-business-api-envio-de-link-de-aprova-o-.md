# PLC-44 — WhatsApp Business API (envio de link de aprovação, notificações de status, chat)

- Origem: E. Integrações e operação externa (Planos de melhorias e correções)
- Status auditoria: PRONTO (23/12) | Prioridade: P2 | Esforco: G
- Impacto no negocio: o aprovador não recebe o link pelo canal que mais usa.

## Estado real conferido

**IMPLEMENTADO NO CODIGO — conferido em 23/12 contra a `main`.**

- Canal na outbox: `supabase/migrations/20261218230000_whatsapp_provedor_zapp_web_v2.sql`
  fecha `whatsapp` no provedor `zapp_web_v2` e permite a linha existir ativa — sem ela o
  `upsert` de `/admin/notificacoes` violava os dois CHECKs e o canal nao podia ser ligado.
- Envio real: `supabase/functions/dispatch-notification-queue/notification-whatsapp.ts`
  chama a porta unica do Zapp (`external-send-message`, `project=brindes_sicoob`) em
  `:66-70`; o texto (linha `:30`) concatena `action_url` em `:34`, que e o link de
  aprovacao enviado ao aprovador.
- Decisao de canal: `notification-channels.ts` → `canaisHabilitados()` so inclui
  `whatsapp` quando o colaborador liga; `buscarWhatsapp()` usa `profiles.phone`.
- Tela do colaborador: `src/components/settings/NotificationPreferences.tsx:32` liga/desliga.
- Tela do administrador: `src/pages/admin/notificacoes/EditorDialog.tsx:26` rotula o canal.

Nao ha chat de ida e volta pelo WhatsApp neste sistema: conversa e responsabilidade do
Zapp Web V2 (dono do dado de comunicacao). Aqui o canal e de **notificacao de saida**,
que e o que a ficha cobre (link de aprovacao e mudanca de status).

## O que falta

Nada. A integracao com a API e o canal na outbox estao implementados.

## Camadas afetadas

- Banco (`notification_channels`), edge (`dispatch-notification-queue`), admin, perfil

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- Colaborador com telefone e `whatsapp_enabled` recebe a notificacao com o link de aprovacao pelo Zapp Web V2; sem telefone, cai so nos canais app/email.

## Estado final

- PRONTO — ja em `main`.
