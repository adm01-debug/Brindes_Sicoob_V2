# EDG-27 — Alerta de novo dispositivo sem e-mail e sem autenticação

- Origem: E-mail / notificação (Edge Functions e integrações)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: titular não é avisado de login suspeito; terceiros podem gerar alertas falsos para qualquer conta.

## Estado real conferido

RESOLVIDO — o trabalho já estava no código, faltava o registro. `supabase/functions/detect-new-device/index.ts` valida o JWT com `authorize(req)` (`:39`) e exige que o `userId` do corpo seja o do token (`:58`), então ninguém dispara alerta em nome de terceiro; o e-mail sai pelo sistema transacional (`deliverTransactionalEmail` `:155`, template `security_new_device`) para o e-mail do próprio token, e `device_login_notifications.email_sent` só vira `true` quando a entrega é aceita.

## O que falta (auditoria)

nada identificado no código. Para valer em produção, a função precisa estar publicada no próximo `PUBLICAR`.

## Camadas afetadas

- `supabase/functions/detect-new-device/index.ts`
- `supabase/functions/send-transactional-email/`

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- Edge Function já publicada no runtime; a lógica lê `user_known_devices`, `device_login_notifications` e `workspace_notifications` com service role.

## Dependencias

- Publicação das funções (verba de vaga da org Supabase).

## Criterio de aceite

- `OPTIONS`/POST sem token retorna 401; POST com `userId` diferente do token retorna 403 — conferido por leitura de `:39-59`.

## Estado final

- RESOLVIDO no código; sem alteração de schema.
