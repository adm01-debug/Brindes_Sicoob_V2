# FE-132 — Match recorre a 24 produtos fictícios e analisa no máximo 500 produtos

- Origem: 13. Mockup, IA e Match (Frontend núcleo)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: M
- Impacto no negocio: pode sugerir produto inexistente e deixa de achar similares fora dos primeiros 500.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

tirar o fallback mock, buscar no servidor e cobrir o catálogo inteiro.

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

- **PRONTO (conferido em codigo e testes).** Os dois pontos da ficha foram fechados:
  1. **Fim do mock em producao.** `ProductMatchPage.tsx:69-72` (`escolherProdutos`) so devolve
     `MOCK_MATCH_PRODUCTS` quando `isDemoMode()`; com catalogo real carregado usa o catalogo, e em caso de
     falha devolve `[]` com a tela `MatchSemCatalogo` (`:74-`) explicando o erro, em vez de apresentar produto
     inventado como real.
  2. **Teto de 500 itens.** `useCandidatosDaCategoria` (`:47-67`) busca na origem por `main_category_id` com
     `limit: 1000`, porque o catalogo tem mais de 6.100 itens e a busca geral parava em 500 — produto de
     outra faixa alfabetica nunca entrava no calculo. O comentario no codigo registra a causa.
- **Testes:** `tests/pages/ProductMatchPage.candidatos-categoria.test.tsx` e
  `tests/pages/ProductMatchPage.catalogo-indisponivel.test.tsx`.

