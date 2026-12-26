# ADM-40 — Tendência setorial sempre "estável" e categoria adivinhada pelo nome

- Origem: BI (`/ferramentas/bi`) — origem dos números (tarefa 4) (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: o setor nunca mostra produto "em alta" ou "em queda" com dado real.

## Estado real conferido

IMPLEMENTADO

O corpo desta ficha estava desatualizado. Das duas metades do "o que falta", uma já estava
resolvida e a outra não.

**Janela comparada — já existia.** `20261130120000_adm40_industry_trend_window.sql` reescreveu
`get_industry_top_products` para devolver `previous_quantity`/`previous_clients` da janela
imediatamente anterior de mesmo tamanho, e `useIndustryTrends.ts` mede a variação em
`computeTrend` com faixa morta de 10% — devolvendo `null` (não "estável") quando não há base de
comparação.

**Categoria real — não existia.** `src/hooks/bi/useIndustryTrends.ts:168` chamava
`deriveCategory(p.product_name)`, que só aplica regex ao **nome**. "Caneca Inox" não casa com
nenhuma regra e caía em "Outros", mesmo pertencendo à categoria real "Casa e Cozinha"; o ranking
agrupa por categoria, então produtos de setores diferentes foram para a mesma pilha. O
`resolveBICategory` já aceitava categoria explícita, mas ninguém a passava.

Agora `fetchCategoryIdsByProduct` → `fetchCategoryNames` leem `products.category_id` e
`categories.name` do catálogo, pelo mesmo caminho da ficha de produto (`invokeExternalDb`), e a
categoria real tem precedência. Se o catálogo não responder, `logger.warn` e o ranking continua
com a heurística — setor com categoria aproximada é melhor que setor vazio. A busca é uma
chamada por lote (`in.(...)`), não uma por produto.

## O que falta (auditoria)

Nada.

## Camadas afetadas

- 

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- Categoria do catálogo tem precedência sobre a heurística — provado em
  `tests/hooks/bi/useIndustryTrends.categoria-real.test.tsx` (2 casos).
- Catálogo fora do ar não apaga o ranking — provado.
- Suite do BI: 68/68; `tsc --noEmit` limpo; eslint 0 erros. 

## Estado final

- RESOLVIDO — janela (já existente) + categoria real (implementada nesta entrega).
- Não verificado contra produção: sem credencial Supabase nesta sessão, a leitura real do
  catálogo pelo bridge não foi exercitada; o teste cobre o contrato com `invokeExternalDb`.

## Remedição 2026-12-17 (verificação própria)

Janela anterior e categoria real implementadas.

- `supabase/migrations/20261130120000_adm40_industry_trend_window.sql` expoe `previous_quantity` (janela anterior);
- `src/hooks/bi/useIndustryTrends.ts:89` `computeTrend(total, previous)` com deadband de 10%; `:57` `MIN_SECTOR_COMPANIES = 3`; `:48` `dataStatus: "insufficient"` quando a amostra nao fecha;
- categoria resolvida por `resolveBICategory` (`src/lib/bi/categoryResolver.ts`, importado em `useIndustryTrends.ts:12`), sem regex local duplicada.

Medicao: `git grep`/`git ls-tree` contra `origin/main` (88742ea9c); os caminhos acima existem e sao consumidos pelo fluxo. O `o_que_falta` original contava apenas arquivos, nao o uso — por isso o item ficou `PARCIAL` por inercia.
