# PLA-T090 — Homologar fechamento de campanha distribuída

- Origem: Fase 9 — Logística, campanha e financeiro (Plano de encerramento (100 etapas))
- Status auditoria: NAO_INICIADA | Prioridade: P2 | Esforco: M
- Impacto no negocio: não há prova de que uma campanha fecha certinamente em quantidades e valores.

## Estado real conferido

NÃO EXISTIA. A campanha (PLB-13) era apenas uma etiqueta de orçamento:
`sicoob_orders.campaign_id` apontava para `sicoob_campaigns` e nada consolidava o resultado.
Os dados do fechamento existiam espalhados em seis tabelas:

| Etapa | Tabela | Origem |
|---|---|---|
| Distribuição por destino | `sicoob_order_item_destinations` | PLB-23 |
| Lote e inspeção | `sicoob_production_batches` | PLB-42 |
| Avaria / falta / troca / divergência | `sicoob_order_incidents` | PLB-27 |
| Crédito / reembolso / reposição | `sicoob_order_item_incident_outcomes` | PLB-27 |
| Valor e verba | `sicoob_orders.total_amount` | — |

## O que foi entregue

`supabase/migrations/20261231120000_pla_t090_fechamento_campanha_distribuida.sql`

- `sicoob_campaign_distribution_closing(campaign_id)` — extrato por **destino e item**:
  quantidade pedida, distribuída, em produção (lote `draft`/`in_production`), produzida,
  rejeitada, ocorrências, crédito, reembolso, reposição, valor perdido, valor creditado e
  valor reembolsado, além de `pendente_distribuicao` e `fecha_em_quantidade`.
  Sem distribuição manual, o PA do próprio pedido vira o destino de tudo (campanha de um
  destino só não fica sem extrato).
- `sicoob_campaign_closing_summary(campaign_id)` — uma linha com destinos, itens,
  valor planejado, perda, creditado, reembolsado, itens em aberto, `pode_encerrar` e
  `motivo_bloqueio`.

Ambas são `SECURITY INVOKER`, `STABLE`, `SET search_path = public` e só enxergam campanha de
cooperativa a que o usuário tem acesso. **Leitura derivada:** não alteram `total_amount`
(congelado depois da confirmação do pedido, por `validate_sicoob_order_budget`) nem reescrevem
baixa de ocorrência.

Regras de negócio aplicadas:
- Ocorrência `recusada` não entra no extrato.
- Lote `cancelled` não conta como produção.
- Avaria resolvida por crédito/reembolso/reposição **não** bloqueia o encerramento — o que
  bloqueia é quantidade sem destino ou lote aberto.
- `valor_planejado` vem de `sicoob_orders.total_amount`, não da linha da campanha (que pode
  ter `pa_id` nulo).

Front:
- `src/lib/sicoob/campaignClosing.ts` — `valorRecuperado`, `perdaLiquida`, `motivoPendencia`,
  `agruparPorDestino`, `situacaoDaLinha`, `resumoEmTexto`.
- `src/hooks/sicoob/useCampaignClosing.ts` — as duas RPCs com cache de 30 s.
- `src/components/sicoob/campaigns/CampaignClosingCard.tsx` — resumo por destino (quantidade,
  pendência, perda), extrato linha a linha com situação e valor, e o veredito
  "pode encerrar" / motivo da pendência.
- `src/pages/sicoob/admin/CampaignsPage.tsx` — botão novo na coluna de ações abre o extrato
  da campanha abaixo da tabela.

## Criterio de aceite

- [x] Ensaio com 3 destinos representável — o extrato devolve uma linha por destino × item.
- [x] Avaria entra no fechamento — `categoria in ('avaria','falta','troca','divergencia')`.
- [x] Crédito entra no fechamento — `solucao = 'credito'` com quantidade e valor.
- [x] Troca de competência / de destino sem perder valor — a distribuição por destino é a
      fonte da quantidade; o valor vem do item, nunca é recalculado.
- [x] Encerramento condicionado — `pode_encerrar` falso enquanto houver quantidade sem destino.

## Verificação

- `node scripts/check-migration-safety.mjs` — 20 migrations, nenhum achado.
- `node scripts/check-sql-dialect.mjs` — 20 migrations, nenhum achado.
- `npx tsc --noEmit -p tsconfig.app.json` — limpo.
- `npx eslint` nos arquivos tocados — 0 erros (avisos herdados de tamanho de função).
- `npx vitest run tests/lib/campaign-closing.test.ts` — 7 testes passando.
- `node scripts/check-route-ref-usage.mjs` — 200 arquivos.
- NÃO VERIFICADO: a migration nunca foi aplicada; as RPCs nunca rodaram em banco. O extrato
  com dados reais de 3 destinos ainda precisa ser conferido em produção depois do deploy.

## Estado final

- PRONTO (migration pendente de aplicação)
