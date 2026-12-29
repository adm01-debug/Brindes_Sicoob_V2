# FE-081 — Limite de desconto exibido fixo em 10%

- Origem: 8. Orçamentos (Frontend núcleo)
<<<<<<< HEAD
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: P
=======
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
>>>>>>> origin/main
- Impacto no negocio: o gestor decide a aprovação com uma informação errada.

## Estado real conferido

**RESOLVIDO — o 10% fixo virou a alçada do vendedor, lida do banco.** O limite não está mais escrito na tela.

| Peça | Onde |
| --- | --- |
| Limite por vendedor | tabela `seller_discount_limits`, configurada em `SellerDiscountLimitsAdminPage` e `DiscountManagementPanel.tsx:147,275,291` |
| Leitura | `NegotiationMarkupCard.tsx:33` — `maxDiscountPercent: number | null`; `null` significa "sem teto definido", não zero |
| Efeito na UI | `DiscountStatus` (`:44-48`) só compara quando há limite: se o desconto **real** (descontando o markup) passa da alçada, avisa que precisará de aprovação; se o **aparente** está dentro, mostra verde |
| Desconto aparente x real | o card separa o desconto que o cliente *acha* que recebeu do que a empresa *de fato* abriu. Sem isso o vendedor podia mascarar margem com markup e achar que estava na alçada |
| Roteiro de objeção | `roteiro-de-objecao.ts:65` — mesma regra, `null` quando não há teto |

O caso perigoso (markup esconde desconto acima da alçada) está tratado explicitamente na linha 46.

## O que falta (auditoria)

Nada. O teto vem do cadastro do vendedor, com o caso de markup resolvido.

## Camadas afetadas

- src/lib/sales/roteiro-de-objecao.ts:65, src/components/quote/NegotiationMarkupCard.tsx:33,44-48, src/pages/admin/SellerDiscountLimitsAdminPage.tsx, src/components/admin/DiscountManagementPanel.tsx:147,275,291

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- 

## Estado final

<<<<<<< HEAD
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

=======
- RESOLVIDO
>>>>>>> origin/main
