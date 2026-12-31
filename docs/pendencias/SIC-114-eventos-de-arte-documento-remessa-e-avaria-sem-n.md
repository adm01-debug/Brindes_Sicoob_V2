# SIC-114 — Eventos de arte, documento, remessa e avaria sem notificação

- Origem: 12. Notificações (Fluxos Sicoob)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: M
- Impacto no negocio: arte aguardando decisão e entrega com avaria passam despercebidas.

## Estado real conferido

A infraestrutura de notificação já existia inteira — tabelas `notifications`,
`notification_channels`, `notification_templates`, `notification_logs`
(`src/hooks/useNotificationPreferences|Channels|Templates.ts`,
`src/lib/notification-channel-catalog|notification-template-render.ts`). O que
faltava era **quem emite**. O único emissor real era
`OrderService.notifyStatusChange` (`src/services/OrderService.ts:488`), que
cobre mudança de status do pedido. Arte, documento, remessa e avaria não
avisavam ninguém: só quem abrisse a tela do pedido descobria.

## O que foi feito

**Catálogo** — `src/lib/sicoob/notification-events.ts`. Define cada evento com
tipo, categoria, prioridade e canais, e constrói o texto:

| Evento | Quando | Prioridade | Canal |
| --- | --- | --- | --- |
| `art_pending_decision` | versão de arte enviada (`pending_review`) | 8 | in-app |
| `art_approved` / `art_rejected` | `review_art_attachment` decidiu | 3 / 7 | in-app |
| `document_available` | documento passou pelo verificador | 4 | in-app |
| `shipment_in_transit` | remessa saiu para entrega | 2 | in-app |
| `shipment_delivered` | entrega confirmada | 3 | in-app |
| `incident_opened` | ocorrência aberta/reaberta | 10 | in-app |
| `incident_resolved` | ocorrência resolvida ou recusada | 5 | in-app |

`incidentTransitionDraft` concentra a regra de transição: `em_analise` e
`aguardando_cooperado` **não** geram aviso (é trabalho em andamento, não
notícia).

**Emissor** — `src/services/sicoob/notificationService.ts`. Chama a RPC
`notify_internal_event` e engole todo erro no `catch`: aviso nunca derruba a
ação de negócio. Isso foi verificado de fato — `sicoobDocumentIngestService.test.ts`
roda com um mock que não tem a RPC e o documento continua sendo ingerido,
enquanto o erro aparece só no log.

**Destinatário resolvido no servidor** — migration
`20261221180000_sic114_notificacoes_arte_documento_remessa_avaria.sql`.
`notify_internal_event` faz `SECURITY DEFINER` com `search_path` fixo, lê
`profiles.role_id → roles.name`, grava uma linha por destinatário (exceto o
autor) e devolve quantos foram avisados. O navegador não escolhe quem recebe.
`EXECUTE` restrito a `authenticated` + `service_role`.

**Pontos ligados:**

- `src/hooks/sicoob/useOrderIncidents.ts` — `sicoob_open_order_incident` e `sicoob_transition_order_incident`
- `src/services/quoteItemArtVersionService.ts` — `uploadQuoteItemArtVersion` (avisa ao entrar em revisão) e `reviewQuoteItemArtVersion`
- `src/services/sicoob/documentIngestService.ts` — `ingest`
- `src/services/sicoob/fulfillmentService.ts` — `updateShipment`

## Decisão de escopo: sem e-mail para avaria

O e-mail transacional resolve o destinatário **a partir do pedido**
(`resolve.ts`, `ORDER_EVENTS`), ou seja, avisaria o cooperado. Uma ocorrência
aberta internamente não deve cair no cooperado — o texto registra avaliação
interna. Por isso todos os eventos SIC-114 são in-app; o cooperado continua
sendo avisado pelo e-mail de status do pedido que já existia.

## Camadas afetadas

- Front (catálogo, hooks, serviços), banco (RPC nova), RLS herdada de `notifications`

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`
- Aviso é acessório: falha de notificação nunca aborta aprovação de arte, ingestão de documento ou transição de remessa/ocorrência.
- Aviso interno nunca vira e-mail para o cooperado.

## Raio de impacto

- `notifications` passa a receber linhas para os perfis `admin` e `manager`
- Nenhuma tabela nova; nenhuma policy alterada

## Dependencias

- Migration `20261221180000_…` aplicada em produção (senão a RPC falha e o aviso cai no log — a ação continua funcionando)

## Criterio de aceite

- Todo evento da tabela acima gera linha em `notifications` para admin/manager, menos o autor
- Transição `em_analise`/`aguardando_cooperado` não gera aviso
- Falha da RPC não impede a ação de negócio
- `tests/lib/sicoob/notification-events.test.ts` (7 casos) verde

## Verificação executada

- `npx vitest run tests/lib/sicoob/notification-events.test.ts` → 7/7
- `npx vitest run` nos 6 arquivos das áreas tocadas (ocorrências, documento, arte, painel) → 40/40
- `node scripts/check-typecheck-baseline.mjs` → 0/0
- `node scripts/check-eslint-baseline.mjs` → 4 globais (herdados), sem regressão nos 32 arquivos alterados
- **NÃO VERIFICADO**: aplicação da migration em produção (sem credencial nesta sessão) e entrega real de uma notificação ponta a ponta.

## Estado final

- PRONTO — código, migration, testes e gates verdes. Falta apenas aplicar a migration.
