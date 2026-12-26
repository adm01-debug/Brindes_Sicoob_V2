# SIC-123 — Indicadores de eficiência da jornada

- Origem: 13. Relatórios/dashboards para cooperativa (Fluxos Sicoob)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: M
- Impacto no negocio: comparar prazo real por etapa entre pedidos, cooperativas e vendedores, provando reducao de prazo e retrabalho para vender o portal a outras cooperativas.

## Estado real conferido

Os eventos por etapa **ja existiam**: `record_sicoob_order_status_event()`
(`supabase/migrations/20260912110000_sicoob_order_status_events.sql`) grava em
`sicoob_order_history (order_id, user_id, previous_status, new_status, comment, created_at)`
a cada mudanca de status. Nenhuma tabela nova foi necessaria.

O que faltava era a **metrica com denominador**: nao havia tabela `sicoob_kpi`/`sicoob_metric`,
`usePurchasingMetrics` cobria apenas o SLA de 24h de aprovacao, e `SicoobKpiPage.tsx` mostrava
volume, mix de produto e conciliacao de ocorrencias — nenhum tempo por etapa.

## O que foi entregue

- `src/lib/sicoob/stageMetrics.ts` — `agruparEventosPorPedido`, `calcularTemposDeEtapa`
  (media + mediana + **amostra** por etapa), `filtrarPorPeriodo`, `formatarDuracao`, `horasEntre`.
  A duracao de cada etapa e o intervalo entre o evento que entrou no status e o evento seguinte;
  a ultima etapa aberta nao entra na media (sem fim, sem amostra), o que mantem o denominador honesto.
- `src/hooks/sicoob/useStageMetrics.ts` — le `sicoob_order_history` do periodo (limite 5000 linhas),
  queryKey `['sic123','etapas',...]`.
- `src/components/sicoob/reports/StageTimeCard.tsx` — ciclo medio e mediano (porta a porta) e
  tempo medio por etapa com numero de amostras; estados de carregando, erro e vazio; rotulos PT-BR.
- `src/pages/sicoob/reports/SicoobKpiPage.tsx` — card inserido logo abaixo de volume/mix de produto.
- `tests/lib/stage-metrics.test.ts` — 6 testes (agrupamento, ordem fora de sequencia, etapa aberta,
  mediana par/impar, formatacao de duracao).

## O que NAO foi coberto

- Nao ha quebra por cooperativa/vendedor na UI (a lib recebe a lista e pode ser filtrada antes;
  falta somente a selecao do filtro na tela).
- Tempo de retrabalho (pedido que volta de status) nao e contado separadamente — entra como
  mais uma amostra da etapa.

## Camadas afetadas

- Front: `src/lib/sicoob/stageMetrics.ts`, `src/hooks/sicoob/useStageMetrics.ts`,
  `src/components/sicoob/reports/StageTimeCard.tsx`, `src/pages/sicoob/reports/SicoobKpiPage.tsx`
- Banco: nenhuma migration — usa `sicoob_order_history` e a RLS ja existente
  (`sicoob_orders_read_scoped` / `sicoob_actor_can_manage_fulfillment`)

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`
- A RLS de `sicoob_order_history` ja limita o que cada papel enxerga; a metrica herda esse escopo.

## Raio de impacto

- Somente a pagina `/sicoob/relatorios/kpi` (leitura). Nenhum efeito em pedido, aprovacao ou financeiro.

## Dependencias

- `sicoob_order_history` populado pelo trigger de mudanca de status (existe desde 20260912).

## Criterio de aceite

- [x] Cada mudanca de status registrada com timestamp (trigger existente)
- [x] Tempo medio e mediano por etapa com numero de amostras visivel
- [x] Ciclo total medio/mediano do pedido
- [x] Estados de carregando, erro e vazio
- [x] Testes unitarios da lib em verde (6/6) e `tsc`/`eslint` limpos

## Estado final

- PRONTO no codigo, **NAO VERIFICADO** em runtime: a pagina nao foi aberta em browser autenticado
  e nao ha credencial Supabase nesta sessao para conferir os dados reais de `sicoob_order_history`.
