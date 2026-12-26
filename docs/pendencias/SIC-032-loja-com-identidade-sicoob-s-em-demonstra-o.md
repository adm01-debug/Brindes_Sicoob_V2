# SIC-032 — Loja com identidade Sicoob só em demonstração

- Origem: 4. Catálogo da cooperativa (Fluxos Sicoob)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: M
- Impacto no negocio: a experiencia mostrada ao cliente em demonstracao nao era a que o usuario real recebia.

## Estado real conferido

A loja real (`src/pages/sicoob/StorePage.tsx`, rota `/loja`) tem catalogo, busca, filtro de verba e carrinho,
mas **nao tinha** a abertura visual que a demo (`StorefrontDemoPage.tsx`, rota publica) exibe: hero, ocasioes
e "como funciona". O cliente em demonstracao via uma loja; o usuario autenticado via uma lista.

## O que foi implementado

1. `src/components/sicoob/store/StoreHero.tsx` — hero da demo portado, CTA apontando `#produtos` (id real,
   nao `#produtos-demo`) e `#como-funciona`.
2. `src/components/sicoob/store/StoreOccasions.tsx` — as 4 ocasioes da demo **com filtro real**:
   `productMatchesOccasion` casa por tag (`endomarketing`, `datasComemorativas`, `nicho`, `temas`,
   `publicoAlvo`, sempre case-insensitive) e cai para `category.name` quando a origem nao traz tag.
   Os botoes sao `aria-pressed` com toggle e mostram a contagem real de produtos por ocasiao.
3. `src/components/sicoob/store/StorePurchaseSteps.tsx` — secao `#como-funciona` que o hero referencia
   (antes o link levaria a lugar nenhum na loja real).
4. `StorePage.tsx` — hero e ocasioes entre o header e o `<main id="produtos">`; `activeOccasion` entrou no
   filtro de `visibleProducts` junto com `activeBudget`.

**Nao copiado da demo, de proposito:** o `<aside>` com o aviso "produtos, precos e disponibilidade
fictícios", e a lista de produtos mock (`products`, `occasionProducts`). A loja real mantem o catalogo
vindo de `useProductsCatalog`.

## Camadas afetadas

- front (loja autenticada)

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`
- preco exibido continua sendo o real do fornecedor; nenhuma alteracao em carrinho, verba ou orcamento

## Raio de impacto

- `StorePage` — apenas render e memo de filtro; `BudgetFilter` e paginacao preservados
- nenhuma edge, migration ou servico tocado

## Dependencias

- `useProductsCatalog` (catalogo real)
- `/brand/store/hero-brindes-v1.webp` (asset ja existente)

## Criterio de aceite

- [x] hero com o mesmo texto e imagem da demo
- [x] ocasioes filtram o catalogo real e alternam (clicar de novo limpa)
- [x] link "Como funciona" tem destino na pagina
- [x] `tsc` limpo
- [x] `eslint` 0 erros nos arquivos novos
- [x] `tests/sicoob/store-occasions.test.ts` — 5/5, cobrindo tag, fallback por categoria, nao-casamento e caixa
- [x] `app-router-parity` + `PAWalletPage` seguem verdes (13/13 no conjunto)

## Estado final

- PRONTO (codigo) — **NÃO VERIFICADO em navegador**: render real na rota `/loja` autenticada nao foi
  executado nesta sessao. Assets e classes sao os mesmos da demo, que ja renderiza em producao.
