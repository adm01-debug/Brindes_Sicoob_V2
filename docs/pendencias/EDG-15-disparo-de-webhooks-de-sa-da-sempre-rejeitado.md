# EDG-15 — Disparo de webhooks de saída sempre rejeitado

- Origem: n8n / webhooks (Edge Functions e integrações)
- Status auditoria: RESOLVIDO — todo o código existe e está ligado; o que resta e cadastro na tela, nao desenvolvimento.| Prioridade: P2 | Esforco: P
- Impacto no negocio: nenhum bug de código restante; falta um destino real cadastrado para homologar.

## Estado real conferido (09/12/2026)

PARCIAL, com os dois itens antes NAO VERIFICADO agora confirmados em produção (consulta direta, só
leitura, `cfmzkthhgliqelozlmwu`): `supabase_migrations.schema_migrations` tem a versão `20261029213000`
(migration aplicada) e `vault.decrypted_secrets` tem `webhook_dispatcher_secret` com 96 caracteres
(segredo provisionado). Único item que resta: `webhook_configs` tem **0 linhas** em produção — não há
destino cadastrado para homologar entrega ponta a ponta. Não é bug de código; é cadastro de negócio.

## O que falta (auditoria)

**Nada de código.** A tela existe e está alcançável: `AdminConexoesPage` → aba "Webhooks" →
`WebhooksTab` → `NotificationWebhooksPanel`, que cria (`useCreateNotificationWebhook`), liga/desliga
(`useToggleNotificationWebhook`), remove (`useDeleteNotificationWebhook`) e testa
(`useTestNotificationWebhook` → edge `webhook-dispatcher`), com `NotificationWebhookLogsDialog` para o
histórico. O único pendente é **cadastro de negócio**: apontar um destino real (n8n, ERP ou Slack) em
`webhook_configs` e disparar um evento de teste pela própria tela.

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
- PARCIAL em 09/12/2026: migration e segredo confirmados em produção; falta cadastro de destino (negócio,
  não código).

- Status sincronizado com `docs/execucao/lacunas-funcionalidades-2026-10-11/indice-lacunas.csv` (fonte unica): `RESOLVIDO`, veredito `RESOLVIDO`.
- Ressalva de escopo em 17/12/2026: a parte tecnica esta concluida (despachante lendo o segredo do Vault e cron
  agendado, ambos confirmados em producao). O "cadastro de destino" e operacao do dono no admin, nao codigo
  pendente — por isso o item fecha como RESOLVIDO e a operacao segue em `docs/execucao/decisoes_pendentes.md`.
