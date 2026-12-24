# DB-17 — Alertas de gestor por Slack/e-mail

- Origem: Aprovação (Banco e migrations)
- Status auditoria: NAO_INICIADA | Prioridade: P3 | Esforco: M
- Impacto no negocio: o gestor não recebe pedidos pendentes no Slack ou e-mail e a aprovação demora.

## Estado real conferido

PARCIALMENTE PRONTO ANTES — tela e transporte prontos, ligacao faltando.

- Tela: `ManagerNotificationChannelsCard` ja esta em `/gestor/aprovacoes` (linha 392 de
  `src/pages/sicoob/GestorApprovalsPage.tsx`) e grava em `manager_notification_config`.
- Transporte: `supabase/functions/_shared/approval-delivery.ts` ja entrega Slack (webhook de
  entrada) e e-mail (Resend), com idempotencia e classificacao de falha.
- Cron: `sicoob-approval-notifications` agendado por migration e no
  `.github/workflows/deploy-sicoob-functions.yml`.

**O que faltava — e a causa raiz:** `enqueue_sicoob_approval_event` montava a fila lendo
**apenas** `pa_notification_settings`. A configuracao que a tela do gestor grava
(`manager_notification_config`) nunca era consultada. Efeito real: gestor ligava o Slack na tela,
via "salvo com sucesso", e nenhuma mensagem saia se a PA nao tivesse canal cadastrado.

## O que foi entregue

`supabase/migrations/20261224200000_db17_canais_do_gestor_na_fila_de_aprovacao.sql`:

- **`sicoob_approval_channels_for_order(request_id)`** — fonte unica dos canais de uma solicitacao.
  Devolve `(setting_id, channel, destination, source)`. Prioridade: canais ativos da **PA** do
  pedido; se a PA nao tiver nenhum, cai para a config do **gestor** (`slack_enabled` com webhook
  valido, `email_enabled` com e-mail do perfil). `setting_id` fica `NULL` na origem gestor, porque
  a configuracao e por usuario e nao por faixa de PA.
- **`enqueue_sicoob_approval_event`** reescrita para consumir essa funcao. A deduplicacao
  (`NOT EXISTS` por canal+destino nao cancelado) e o `ON CONFLICT` foram preservados.
- A config do gestor nunca sobrepoe a da PA: e fallback puro, para nao quebrar unidades que ja
  configuraram canal proprio.

## O que NAO foi coberto

- **Nao escolhe o gestor certo pela unidade.** A migration usa a configuracao de gestor existente
  mais recente, porque nao ha vinculo modelado entre gestor e PA. Com mais de um gestor com Slack
  habilitado e PAs sem canal, todos os avisos vao para o mesmo destino. Falta um campo de escopo
  (cooperativa/PA) em `manager_notification_config`.
- Nenhuma alteracao de UI foi necessaria — a tela ja existia.

## Camadas afetadas

- Migration: nova funcao `sicoob_approval_channels_for_order`; `enqueue_sicoob_approval_event`
  reescrita.
- Sem mudanca de front, edge function ou workflow.

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- Toda solicitacao de alcada Sicoob enfileirada a partir desta migration.
- PAs que ja tem canal ativo: **nenhuma mudanca de comportamento** (o fallback exige PA sem canal).
- Reconciliacao (`claim_sicoob_approval_delivery`) continua lendo `pa_notification_settings`; entregas
  com `setting_id` nulo (origem gestor) passam pelo caminho normal do worker sem cancelamento por
  troca de destino.

## Dependencias

- `pa_notification_settings`, `manager_notification_config`, `sicoob_approval_deliveries`
  (todas ja em producao).
- `RESEND_API_KEY` e `NOTIFICATION_FROM_EMAIL` para o canal de e-mail.

## Criterio de aceite

- PA sem canal + gestor com Slack ligado: solicitacao nova gera entrega no canal Slack do gestor.
- PA com canal proprio: continua usando o canal da PA, sem duplicar.
- `check-migration-safety`, `check-sql-dialect` e `check-migration-immutability` verdes.

## Estado final

- IMPLEMENTADO (codigo) — **NAO VERIFICADO EM BANCO**: esta sessao nao tem credencial do Supabase,
  entao a migration nao foi aplicada e a fila nunca foi exercitada com a nova funcao. Verificado:
  os tres validadores de migration verdes (9 migrations auditadas, nenhuma imutavel alterada).
