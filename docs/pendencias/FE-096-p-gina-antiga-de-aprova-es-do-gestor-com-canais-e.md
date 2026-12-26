# FE-096 — Página antiga de aprovações do gestor (com canais e-mail/Slack) órfã

**Status:** PRONTO
**Prioridade:** P3
**Camada:** frontend + edge function

## Auditoria original

"a configuração de canais de alerta prometida não existe" e "remover a página
duplicada".

## Estado real conferido

A ficha estava desatualizada: os canais de alerta existem e funcionam ponta a
ponta, e a página de evidência não é órfã.

### Canais de notificação do gestor

- Configuração na UI: `ManagerNotificationChannelsCard` montado em
  `GestorApprovalsPage.tsx:26,392`.
- Configuração administrativa: `NotificationSettingsTab` em
  `SicoobManagementPage.tsx:9,101` e em modo somente leitura em
  `GestorAlertsPage.tsx:1,22`.
- Persistência: `src/services/sicoob/managerNotificationConfigService.ts`.
- Entrega: edge function `sicoob-approval-notifications/index.ts:20` aceita
  `channel === "slack"` ou `"email"`, com teto por IP via `guardPublicEndpoint`
  (PLC-38).
- Envio: `supabase/functions/_shared/approval-delivery.ts:41` Slack e `:56`
  e-mail via Resend. O Slack valida protocolo, host exato `hooks.slack.com`,
  prefixo `/services/` e rejeita usuário, senha, porta, query e fragmento — sem
  janela de SSRF. O e-mail valida o destinatário e falha com
  `email_not_configured` quando falta credencial, em vez de fingir sucesso.

### Página de evidência

`AdminEvidenciaAprovacaoPage.tsx:193` é referenciada pela rota em
`src/routes/config/admin.ts:79` via `lazyWithRetry`. Não é órfã: é a tela
administrativa de evidência de aprovação, complementar à tela do gestor, sem
duplicidade de função.

## Verificação

Leitura de código com evidência de arquivo:linha acima. Não foi necessário
alterar nada.
