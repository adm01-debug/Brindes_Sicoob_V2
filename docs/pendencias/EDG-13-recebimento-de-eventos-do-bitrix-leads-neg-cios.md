# EDG-13 — Recebimento de eventos do Bitrix (leads/negócios)

- Origem: CRM / Bitrix (Edge Functions e integrações)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: M
- Impacto no negocio: mudanças de negociação feitas fora do portal passam a formar negócio no CRM próprio.

## Estado real conferido

A auditoria pedia "endpoint específico com validação por token de aplicação". Isso **não existe e não deve
existir**: o objetivo do projeto é substituir o Bitrix24, então um endpoint que só o Bitrix chama seria criar
dependência nova da ferramenta que estamos deixando. O endpoint genérico já existe e é melhor:

| Peça | Onde | O que faz |
|---|---|---|
| `webhook-inbound` | `supabase/functions/webhook-inbound/` | resolve a fonte em `inbound_webhook_endpoints` pela chave, valida HMAC com `integration_credentials`, grava em `inbound_webhook_events` |
| `inbound-webhook-processor` | `supabase/functions/inbound-webhook-processor/` | reivindica o evento com lease, roteia e encerra com `handled`/`skipped`/`failed` |
| `routeInboundEvent` | `supabase/functions/webhook-inbound/router.ts` | regra de roteamento por fonte e tipo |

O que faltava de verdade era o **mapeamento**: o evento chegava, ficava em `inbound_webhook_events` como log
e nada acontecia com ele. Nenhum lead/negócio entrava no CRM nativo.

## O que foi implementado

### Banco — `supabase/migrations/20261231190000_edg13_recebimento_de_eventos_de_crm.sql`

| Objeto | Papel |
|---|---|
| `crm_deals.external_id` / `source_system` / `last_event_at` | identificam a origem e quando o negócio foi tocado por último |
| `uq_crm_deals_origem_externa` | um negócio por `(source_system, external_id)` — reenvio do mesmo evento não duplica |
| `crm_deal_events` | trilha de todo evento aplicado, com `action` (`criou`/`atualizou`/`sem_mudanca`) e RLS |
| `crm_valor_do_evento(jsonb, text[])` | `IMMUTABLE`; pega o primeiro campo presente na lista de nomes aceitos (o CRM antigo usa nomes diferentes por tipo: `title`, `TITLE`, `name`, `lead_title`) |
| `apply_crm_deal_event(source, event_type, payload, inbound_event_id)` | cria ou atualiza o negócio; recusa payload sem `external_id`; **nunca** toca em `value`, `stage` nem `quote_id` |

Regra de ouro da função: evento externo **não mexe em dinheiro nem em estágio**. Isso é do portal. Deixar de
fora é o que impede a ferramenta antiga de sobrescrever a negociação depois que a operação é nossa.

### Edge — `supabase/functions/inbound-webhook-processor/index.ts`

- `FONTES_DE_CRM = ["bitrix", "crm", "bitrix24"]` em `router.ts`, normalizadas por `normalizeIdentifier`.
- `ehFonteDeCrm()` decide se o evento vira negócio.
- `aplicarEventoDeCrm()` chama a RPC e traduz o retorno em `handled`/`skipped` com handler `crm_deal:<acao>`.
- O evento de CRM **não** é repassado ao `webhook-dispatcher`: a automação externa não deve reprocessar um
  negócio que já é nosso.

A fonte `bitrix` continua mapeada de propósito. Enquanto a ferramenta antiga mandar evento, ele entra no mesmo
`crm_deals` — é a migração dos dados em curso, não dependência nova.

### Front

| Arquivo | O que faz |
|---|---|
| `src/services/crmDealsService.ts` | `CrmDeal.source_system`/`external_id`/`last_event_at` no select; `listCrmDealEvents(dealId)`, `crmDealEventActionLabel` |
| `src/components/admin/connections/CrmDealEventsPanel.tsx` | histórico externo do negócio com estados de carregando, erro com retry e vazio |
| `src/components/admin/connections/CrmDealsPanel.tsx` | selo "Veio de `<fonte>`" e botão "Ver histórico externo" só quando o negócio é externo |

## Verificação

| Comando | Resultado |
|---|---|
| `node scripts/check-migration-safety.mjs` | verde, 23 migrations |
| `node scripts/check-sql-dialect.mjs` | verde, 23 |
| `deno test supabase/functions/inbound-webhook-processor/ supabase/functions/webhook-inbound/` | 18 passou, 0 falhou |
| `npx tsc --noEmit -p tsconfig.app.json` | limpo |
| `npx eslint` arquivos tocados | 0 erros (1 aviso `max-lines-per-function`, padrão do repo) |
| `npx vitest run tests/services/` | 185 passou em 27 arquivos |

**NÃO VERIFICADO:** a migration não foi aplicada (não há credencial do Supabase nesta sessão); a edge não foi
publicada, então nenhum evento real percorreu o caminho `webhook-inbound` → `apply_crm_deal_event`; a tela não
foi aberta autenticada.

## Criterio de aceite

- [x] Evento de CRM que chega pelo `webhook-inbound` forma ou atualiza negócio em `crm_deals`
- [x] Reenvio do mesmo evento não duplica o negócio
- [x] Payload sem `external_id` é recusado com motivo registrado, sem perder o evento
- [x] Evento externo não altera valor, estágio nem vínculo com orçamento
- [x] Operador vê a origem e o histórico externo do negócio na aba CRM
- [ ] Aplicar a migration e confirmar o caminho com um evento real

## Estado final

- PRONTO no código; pendente de aplicação da migration e de um evento real para fechar a verificação.
