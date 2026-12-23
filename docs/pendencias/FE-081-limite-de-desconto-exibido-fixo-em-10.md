# FE-081 — Limite de desconto exibido fixo em 10%

- Origem: 8. Orçamentos (Frontend núcleo)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: P
- Impacto no negocio: o gestor decide a aprovação com uma informação errada.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

ler o limite do vendedor do orçamento.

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

- **PRONTO (conferido em codigo).** O limite nao e mais fixo: `useQuoteBuilderState.ts:570` obtem
  `myLimit` de `useSellerDiscountLimits()`, que le `seller_discount_limits.max_discount_percent` do vendedor
  logado (`useSellerDiscountLimits.ts:29-33`). `isDiscountExceeded` compara o desconto efetivo do orcamento
  com esse valor e so bloqueia quando ele existe (`useQuoteBuilderState.ts:764-772`) — sem limite cadastrado
  a tela **nao** inventa 10%.
- Exibicao: `QuoteBuilderSummaryColumn` mostra "Seu limite: N%" apenas quando ha valor
  (`:232,242`), e `NegotiationMarkupCard` usa o mesmo numero para avisar que o desconto real excede a alcada
  (`quote/NegotiationMarkupCard.tsx:45-47`). O painel de administracao edita a tabela
  (`pages/admin/SellerDiscountLimitsAdminPage.tsx:207,301`).
- O "10%" que sobrou no codigo e um **exemplo de texto** no campo de motivo da rejeicao
  (`QuoteDiscountApprovalActions.tsx:35`), nao um limite aplicado.

