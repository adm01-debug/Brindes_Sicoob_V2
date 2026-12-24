# DB-07 — Previsão de estoque futuro (reposição)

- Origem: Catálogo (Banco e migrations)
- Status auditoria: NAO_INICIADA | Prioridade: P2 | Esforco: M
- Impacto no negocio: sem estoque, o vendedor não consegue prometer data de reposição e perde a venda.

## Estado real conferido

PARCIAL — a leitura já existia, a escrita nunca foi ligada.

O que já estava pronto antes desta entrega:

- Tabela `public.future_stock_entries` (migration `20260201155941_*`), com
  `expected_quantity`, `expected_date`, `order_date`, `source`
  (`purchase_order|production|transfer|manual`), `source_reference`, `status`,
  fornecedor, notas, índices e RLS (leitura para autenticado; gestão para
  admin/manager; inserção também para vendedor).
- Previsão **vinda do fornecedor**: `src/hooks/stock/stockFetcher.ts:246` lê
  `variant_supplier_sources.next_quantity_1/2/3` e `next_date_1/2/3` do catálogo
  externo e alimenta `FutureStockDialog` (dashboard de estoque) e
  `FutureStockModal` (ficha do produto) com filtro por cor, período e ordenação.

O que faltava: **nada lia nem escrevia `future_stock_entries`**. Um `grep` por
`future_stock_entries` em `src/` e `supabase/functions/` devolvia zero
resultados. A tabela era trabalho de outro agente que parou no banco — a
decisão de compra/produção/interna (o que a Promo sabe e o fornecedor não
publica) não tinha onde ser registrada.

## O que foi entregue

- `src/services/sicoob/futureStockService.ts` — `listarDoProduto`,
  `listarAbertas`, `registrar`, `alterarStatus`; rótulos PT-BR de origem e
  status; `STATUS_ABERTOS`; `resumirPrevisoes()` (função pura) que soma o que
  ainda vai entrar, aponta a próxima data futura e **separa o que venceu e não
  chegou como atraso** — esconder isso faria o vendedor prometer a mesma data
  de novo.
- `src/components/products/FutureStockInterno.tsx` — lista das previsões
  internas do produto (badge de atraso, observação de origem/fornecedor/
  referência), cancelamento com confirmação visual, e formulário de registro
  (quantidade, data, origem, referência, fornecedor, observação) com estado de
  erro e de carregamento. Só habilita o botão com quantidade inteira positiva e
  data preenchida.
- Ligado em `src/components/products/FutureStockModal.tsx` — a ficha do produto
  agora mostra, abaixo da previsão do fornecedor, as previsões internas e o
  formulário.
- `tests/lib/future-stock.test.ts` — 4 casos sobre `resumirPrevisoes`: soma só
  status abertos, próxima data, separação de atrasados, resumo vazio.

## O que NAO foi coberto

- O dashboard de estoque (`FutureStockDialog`) continua mostrando apenas a fonte
  externa. Somar as previsões internas lá exige alterar `stockFetcher`, que hoje
  agrega por produto/variante a partir do catálogo; registrado como próximo
  passo.
- Nenhuma migration nova: a tabela existente já cobre o caso. Não alterei RLS.
- **NÃO VERIFICADO**: sem credencial Supabase nesta sessão, o insert em
  `future_stock_entries` nunca rodou contra banco real. Provado por typecheck,
  lint (0 erros) e testes unitários da lógica pura.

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

- PRONTO (leitura pré-existente + escrita entregue)
