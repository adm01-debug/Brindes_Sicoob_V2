# DOC-19 — Gráfico de histórico de preços do produto

**Status:** PRONTO
**Prioridade:** P3
**Camada:** frontend (leitura) + banco (população)

## Auditoria original

"o vendedor não mostra a evolução de preço ao negociar". Ação: "montar na
página do produto (havendo fonte de histórico no catálogo externo)".

## A fonte de histórico existe

`price_history` é tabela do catálogo externo, listada em
`src/lib/external-db/tables.ts:76` e classificada como sensível em
`supabase/functions/_shared/external-db-config.ts:71` (exige JWT mesmo para
leitura), sem `created_at`/`updated_at` padrão (`:151,170,178` — usa
`recorded_at`).

A tabela é **populada** por `supabase/functions/comparison-price-watcher/index.ts:8`,
que a cada execução grava o preço de venda atual lido do catálogo (`:90`) e
cruza com `user_comparisons` para alertar queda acima de 5% em 7 dias.

## O gráfico está implementado e montado

Cadeia completa, sem elo faltando:

- `src/hooks/useProductPriceHistory.ts:26` — consulta `recorded_at, price` dos
  últimos 180 dias, ordenado ascendente, limite 180 pontos; **falha de consulta
  lança erro** (`:44`) em vez de virar "sem histórico";
- `src/pages/ProductDetail.tsx:337` — o hook é chamado com o id do produto;
- `src/pages/ProductDetail.tsx:395-400` — `<PriceHistoryChart>` recebe
  `data`, `isLoading`, `isError` e `onRetry`;
- `src/components/products/PriceHistoryChart.tsx` — os quatro estados:
  carregando (`:44`, skeleton), erro com botão "Tentar novamente" (`:52-60`),
  vazio com "Sem histórico de preços disponível." (`:66`) e o gráfico
  (`:80-104`, `LineChart` com eixo formatado em R$ e tooltip em pt-BR).

O hook anterior no comparador (`PriceSparkline.tsx:24`,
`HistoricalPriceOverlay.tsx:27`) continua servindo a outra tela — não houve
duplicação, o gráfico completo é o novo consumidor.

## Verificação

`npx vitest run tests/components/products/PriceHistoryChart tests/hooks/useProductPriceHistory`
→ 2 arquivos, 8 testes passando.
NÃO VERIFICADO: volume de linhas de `price_history` em produção para um produto
real (sem credencial nesta sessão); se a tabela estiver vazia para um produto, a
tela mostra o estado vazio correto, sem quebrar.
