# FE-022 — Deep links para o Super Filtro com parâmetros não reconhecidos

- Origem: 2. Catálogo e filtros (Frontend núcleo)
- Status auditoria: RESOLVIDO — aliases implementados e testados | Prioridade: P2 | Esforco: P
- Impacto no negocio: a campanha sazonal sugerida no dashboard não filtra os produtos.

## Estado real conferido

**RESOLVIDO.** `src/lib/catalog-url-aliases.ts` existe e traduz os nomes historicos dos produtores de
deep link (`q` para busca, `categoria`/`category`, `fornecedor`, `sort` — incluindo `nome`, `preco_asc`,
`estoque`, `recentes`) para os nomes canonicos que `/filtros` le. `src/hooks/useCatalogState.ts:28` importa
`readCatalogUrlAliases` e aplica busca, categoria, fornecedor e ordenacao uma unica vez.
`tests/lib/catalog-url-aliases.test.ts` cobre com 7 casos.

## O que falta (auditoria)

**Nada.**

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

- Status sincronizado com `docs/execucao/lacunas-funcionalidades-2026-10-11/indice-lacunas.csv` (fonte unica): `RESOLVIDO`, veredito `RESOLVIDO`.
