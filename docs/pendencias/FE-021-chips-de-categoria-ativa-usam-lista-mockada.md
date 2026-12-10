# FE-021 — Chips de categoria ativa usam lista mockada

- Origem: 2. Catálogo e filtros (Frontend núcleo)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: um filtro de categoria fica ativo sem aparecer na tela e o usuário não sabe por que a lista encolheu.

## Estado real conferido

CatalogActiveFilters.tsx usa useExternalCategoriesQuery (linha 3,25) para resolver o nome de cada categoria ativa no chip, exatamente como useSearch.ts:41-48 já fazia. O comentário nas linhas 12-15 do próprio arquivo documenta a correção da lista mockada de 12 categorias fixas.

## O que falta (auditoria)

nada.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): src/components/catalog/CatalogActiveFilters.tsx:3,25 importa e usa useExternalCategoriesQuery (mesmo hook de useSearch.ts:4,47) para resolver o nome da categoria no chip (resolveCategoryLabel, linhas 16-22), com comentário explícito nas linhas 12-15 dizendo que a busca é sempre no banco porque o id pode ser de qualquer categoria, 'não só das 12 fixas do mock' — confirma que a lista mockada foi removida.
