# ADM-27 — Preferências de notificação (canais, Não Perturbe, resumo) não são aplicadas

- Origem: Notificações e configurações (Admin, BI e IA)
- Status auditoria: PARCIAL | Prioridade: P1 | Esforco: G
- Impacto no negocio: o usuário escolhe "e-mail", "WhatsApp" ou "resumo diário" e continua recebendo só no sino do portal; nenhum e-mail ou WhatsApp sai.

## Estado real conferido

PARCIAL: a regra de preferencia existe em `supabase/functions/send-notification/index.ts:52-103` - le `notification_preferences`, remapeia o envio para o fim do DND, empurra para digest quando `digest_enabled`, senao envia agora. Mas:

- **nada chamava a edge** antes da PR #510, entao DND e digest nunca rodaram;
- `email_enabled` nao tem efeito: `send-transactional-email` manda para o **cliente final** (`quotes.client_email`), nao para o usuario interno, entao nao ha canal de e-mail para alerta interno;
- `whatsapp_enabled` e promessa impossivel: `profiles.phone` tem **0 linhas** com telefone em producao e nao ha provider de WhatsApp configurado. O toggle "WhatsApp (Beta)" em `NotificationPreferences.tsx:31` grava uma preferencia que nenhum codigo le;
- `send-digest` (72 linhas) **nao envia resumo nenhum**: conta as nao lidas por usuario e devolve `users_with_unread`. Nunca consome `notification_digests` nem dispara e-mail.

Entregue nesta rodada: o elo banco -> edge (PR #510).

NAO IMPLEMENTADO

## O que falta (auditoria)

rotear todas as notificações por um serviço único que respeite as preferências; despachantes agendados para DND e resumo; envio de e-mail; provedor de WhatsApp (este depende de credencial externa).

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
