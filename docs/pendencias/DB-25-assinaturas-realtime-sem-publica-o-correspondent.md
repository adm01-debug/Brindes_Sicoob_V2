# DB-25 — Assinaturas Realtime sem publicação correspondente

- Origem: Notificações (Banco e migrations)
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: P
- Impacto no negocio: o selo de "aprovação de desconto pendente", os comentários colaborativos de kit e a lista de pedidos Sicoob não atualizam sozinhos; o usuário precisa recarregar.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

decidir caso a caso entre publicar (com RLS adequada) e trocar por polling, e alinhar o check de hardening com as telas.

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

## Execucao (DB-25)

### Medido antes

O trabalho principal **ja existia** e estava correto: `20261118130100_enable_scoped_business_realtime.sql`
publica 12 tabelas com guarda de RLS e policy; `20261213050000_db25_quote_items_no_realtime.sql`
acrescenta `quote_items`; `20261218260000_var162_realtime_chaves_mcp.sql` acrescenta `mcp_api_keys`;
`20261213060000_db25_hardening_realtime_mede_exposicao.sql` reescreveu o check para medir
**exposicao real** (publicada sem RLS ou sem policy de leitura) em vez de "tabela sensivel publicada".

O que faltava era o **guarda contra regressao**. Existia `scripts/qa/check-realtime-coverage.mjs`
comparando as assinaturas do codigo com `scripts/qa/realtime-publication.json`, mas ele **nao
rodava em lugar nenhum**: nem em `ci.yml`, nem em workflow, nem em hook.

### Conferido, assinatura por assinatura

| Assinatura no codigo | Tabela | Publicada | Policy de leitura |
| --- | --- | --- | --- |
| `McpTab.tsx:81` | `mcp_api_keys` | sim | sim |
| `DiscountApprovalHeaderBadge.tsx:20` | `discount_approval_requests` | sim | sim |
| `RealtimeBadge.tsx:19,22` | `product_views`, `search_analytics` | sim | sim |
| `sicoob/commonService.ts:38` | `sicoob_orders` | sim | sim |
| `useCustomKitsRealtime.ts:25` | `custom_kits` | sim | sim |
| `usePushNotifications.tsx:117,141,163` | `notifications`, `device_login_notifications`, `login_attempts` | sim | sim |
| `useKitCollaboration.ts:107` | `kit_comments` | sim | sim |
| `useRealtimeSync.ts` via `GestorOrcamentos.tsx:48-49` | `quotes`, `quote_items` | sim | sim |
| `useRealtimeSync.ts` via `OrdersPage.tsx:327`, `useQuotes.ts:312` | `orders`, `quotes` | sim | sim |
| `CredentialsChangedBanner.tsx` | `integration_credentials` | **nao, de proposito** | usa polling |

`integration_credentials` e uma das tabelas da lista `proibidas` do manifesto: o canal entrega
a linha completa ao navegador, entao publica-la vazaria segredo em texto puro antes de qualquer
filtro de JavaScript. A tela ja usa o `secrets-manager` por polling. A decisao "publicar ou
polling" que a ficha pedia **ja foi tomada caso a caso** — polling.

### Implementado

| Peca | O que faz |
| --- | --- |
| `.github/workflows/ci.yml` | passo novo `node scripts/qa/check-realtime-coverage.mjs`, ao lado do inventario de segredos |

Sem ele, uma assinatura nova em tabela nao publicada fica **muda em silencio**: a tela abre,
carrega, e nunca atualiza sozinha — exatamente o sintoma que a ficha descreve.

### Evidencia

| Prova | Resultado |
| --- | --- |
| `check-realtime-coverage.mjs` | `13 tabela(s) assinadas, 13 publicadas, 0 faltando` — exit 0 |
| `tests/scripts/realtime-coverage.test.ts` + `useRealtimeSync.test.tsx` + `db25-realtime-quote-items.test.ts` | **26/26** |
| `actionlint .github/workflows/ci.yml` | exit 0 |
| negativa (remover `kit_comments` do manifesto) | `assinada mas fora da publicacao seletiva: kit_comments` — exit 1 |
| restaurado | exit 0 |
