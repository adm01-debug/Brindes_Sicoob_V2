# FE-030 — Selos de inteligência de mercado com dados fictícios na página do produto

- Origem: 3. Produto (Frontend núcleo)
- Status auditoria: PARCIAL | Prioridade: P1 | Esforco: M
- Impacto no negocio: o vendedor pode repassar ao cliente "produto mais vendido / últimas unidades" sem base real.

## Estado real conferido (18/12/2026)

Medido no catálogo oficial de produtos (somente leitura), tabela `products`, produtos ativos:

| medida | valor |
| --- | --- |
| produtos ativos | 8.109 |
| com `is_featured` ("Destaque") | 2.147 |
| com `is_bestseller` ("Mais Vendido") | 596 |
| com os dois | 446 |
| **só com `is_featured`** | **1.701** |

A ficha do produto passava `featured: product.featured` — ou seja `is_featured`, que no cadastro
significa "exibe o produto em posições de destaque no catálogo"
(`src/components/admin/products/sections/ProductFlagsSection.tsx:59`) — para o selo rotulado
**"Mais vendido"**, com o tooltip "Um dos produtos mais vendidos do catálogo". O campo que o negócio
usa para mais vendido é `is_bestseller`, rotulado "Mais Vendido" em
`src/utils/productPdfExport.ts:214`.

Resultado medido: **1.701 produtos (26% do catálogo ativo) eram apresentados ao cliente como mais
vendidos sem estarem marcados como tal**. Não era selo "sem dado": era selo lendo a coluna errada.

### Corrigido nesta entrega

- `src/utils/product-mapper.ts` — `bestsellerVigente()` novo; `marcacoesDoCatalogo()` mapeia
  `is_bestseller` descontando `is_bestseller_expires_at`. Os 596 mais vendidos de hoje têm **todos**
  data de validade preenchida (0 vencidos), e o front não lia essa data: o selo sobreviveria ao fim da
  curadoria.
- `src/lib/external-db/product-types.ts` — `is_bestseller_expires_at` no tipo da linha e no `select`
  do detalhe (`is_bestseller` já vinha; só a validade faltava).
- `src/types/product-catalog.ts` — campo `bestseller` no `Product`, documentado para não ser
  confundido com `featured`.
- `src/components/common/SocialProof.tsx` — o selo "Mais vendido" passa a exigir
  `productFlags.bestseller`; `featured` saiu de `ProductBadgeFlags` para não voltar a ser ligado ali
  por engano.
- `src/pages/product-detail/ProductDetailHeroSections.tsx:236` — passa `bestseller`.
- `tests/components/selo-mais-vendido-sai-de-is-bestseller.test.tsx` — 10 casos. Catraca provada:
  religando o selo a `featured` quebram 2 casos; tirando o desconto de validade quebra 1.

### O que NÃO foi feito (continua aberto)

- **Selo de mercado derivado de venda real.** `is_bestseller` é curadoria do catálogo, não agregação
  de pedidos. A ficha pedia popular e agendar materialized views de inteligência de mercado; isso
  continua sem existir. O que esta entrega resolve é a leitura da coluna errada, não a origem do dado.
- **`src/components/search/SmartSuggestions.tsx` é órfão.** Tem `MOCK_SUGGESTIONS` com
  "Mais vendido este mês" e 1.250 visualizações inventadas, mas **nenhum arquivo o importa** (os
  `SmartSuggestions` montados são outros: `components/cart/CartUtilComponents.tsx:129` e
  `components/kit-builder/KitSmartSuggestions.tsx`). Não chega ao cliente hoje; decidir entre concluir
  com dado real ou remover é decisão do dono.
- **"Últimas unidades"** (`src/pages/sicoob/StorePage.tsx:30`) sai de `product.stock < 10`, dado real
  do catálogo — não é ficção e não foi tocado.

## O que falta (auditoria)

popular e agendar a atualização das MVs e, sem dado real, não exibir selos de mercado.

## Camadas afetadas

- Frontend (ficha do produto), mapeamento do catálogo externo

## Regras de negocio

- `is_featured` = posição de destaque no catálogo. `is_bestseller` = mais vendido. Nunca derivar um do
  outro.
- Marcação de mais vendido vale enquanto `is_bestseller_expires_at` não passou.
- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- Ficha do produto (`/produto/:id`) e qualquer tela que venha a usar `DynamicTrustBadges`.

## Dependencias

- Catálogo externo `doufsxqlfjyuvxuezpln` (somente leitura) — colunas `is_bestseller` e
  `is_bestseller_expires_at`.

## Criterio de aceite

- Produto só com `is_featured` não exibe "Mais vendido". ✅ coberto por teste
- Produto com `is_bestseller` vencido não exibe "Mais vendido". ✅ coberto por teste
- Selo de mercado derivado de venda real. ❌ aberto

## Estado final

- RESOLVIDO em 26/12/2026. A origem agora é venda real, não curadoria nem número inventado.
- Migration `supabase/migrations/20261226120000_fe030_vendas_reais_por_produto.sql` cria a view
  materializada `mv_vendas_por_produto` (só pedidos em `delivered`/`completed`, janela de 180 dias),
  a função `produto_e_mais_vendido(uuid)` (piso de 10 unidades) e o refresh diário às 03:47 via pg_cron.
- A ficha do produto (`ProductDetailHeroSections.tsx`, `TrustActions`) soma a venda real à marcação
  de curadoria: curadoria promove, venda real qualifica — nenhuma das duas origens foi perdida.
- Prova: `scripts/qa/simular-vendas-reais-sicoob.py` — **12 casos, APROVADO**, rodando em Postgres
  descartável dentro do `ci.yml` e do `sicoob-ci.yml`. Evidência em
  `docs/execucao/evidencias/vendas-reais-sicoob.json`.
- Catraca antiga preservada: o selo continua saindo de `is_bestseller` (nunca de `is_featured`),
  travado por `tests/components/selo-mais-vendido-sai-de-is-bestseller.test.tsx` (10/10 verdes).
