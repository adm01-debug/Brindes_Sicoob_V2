# FE-040 — Busca global só procura produtos e clientes

- Origem: 4. Busca (Frontend núcleo)
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: M
- Impacto no negocio: não dá para achar "orçamento 1234" ou "pedido do cliente X" pela busca do topo.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

busca de orçamentos, pedidos, coleções, kits e mockups.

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

## Execucao (FE-040 fechada)

A ficha dizia "NAO IMPLEMENTADO / busca de orcamentos, pedidos, colecoes, kits
e mockups". Falso: `searchByIntent` em `src/components/search/useGlobalSearch.ts:197-203`
consulta 13 fontes.

| Categoria | Consulta | Evidencia |
| --- | --- | --- |
| Produto e Cliente | `executeProductSearch` / `executeClientSearch` | `:198-199` |
| Orcamento | `.from('quotes')` | `:526` |
| Pedido | `.from('sicoob_orders')` | `:550` |
| Colecao / Kit / Mockup | `collections` / `custom_kits` / `generated_mockups` | `:573`, `:596`, `:619` |
| Arte, lembrete, template, categoria, componente, midia, magic up | demais `.from(...)` | `:642` a `:784` |

A paleta esta montada no topo (`Header.tsx:146`), dentro de `Suspense`.

**Regressao corrigida no caminho:** a PLB-03 ("Voce quis dizer...") passou a usar
`useExternalCategoriesQuery` dentro de `SmartSearchInput`, que exige `QueryClient`;
o teste que monta o input isolado quebrou (`No QueryClient set`). O teste agora
substitui o hook — `tests/components/search/SmartSearchInput.test.tsx`.

Verificado: `tests/components/search/` **70/70** (7 arquivos). Antes do ajuste: 1 falha.
