# FE-093 — Componentes de pedido órfãos

- Origem: 9. Pedidos e gestão de compras (Frontend núcleo)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: a solicitação formal de revisão ao fornecedor não existe na tela.

## Estado real conferido

`RevisionRequest` (`src/components/orders/RevisionRequest.tsx`) é importado e renderizado em
`OrderSellerActions.tsx:7,59-65`, que por sua vez é usado em `src/pages/OrderDetailPage.tsx:34,85`,
roteado em `/pedidos/:id` (`src/App.tsx:166`) e alcançável por navegação real. Não existe nenhum
duplicado: `find src/components/orders -iname "*revision*"` e `grep -rln "RevisionRequest" src/`
retornam só esse componente e o arquivo que o consome.

## O que falta (auditoria)

nada — já ligado ao pedido, sem duplicados.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente, confirmado
  manualmente sem duplicados): `RevisionRequest` já está ligado ao pedido via `OrderSellerActions.tsx`
  → `OrderDetailPage.tsx` → `/pedidos/:id`, sem nenhum componente duplicado em `src/components/orders`.
