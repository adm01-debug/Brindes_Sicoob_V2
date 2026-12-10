# FE-051 — Mini-carrinho com checkout e cupom (modelo e-commerce) órfão

- Origem: 5. Carrinho (Frontend núcleo)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: nenhum hoje; é resíduo de outro modelo de negócio.

## Estado real conferido

CartHeaderButton.tsx e o mini-carrinho do header ('Meu orcamento'); nao existe componente MiniCart separado (busca por MiniCart/mini-cart no src nao retornou nada). CouponInput esta integrado (linha 319, calcula desconto real sobre subtotal). O botao 'cart-checkout-cta' (linhas 347-364) navega para /orcamentos/novo levando cartId, itens, couponCode e discountAmount — a decisao de negocio (nao ter checkout tipo e-commerce, e sim converter em orcamento com o cupom aplicado) ja foi tomada e implementada.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): src/components/cart/CartHeaderButton.tsx:20,319 integra CouponInput (cupom real com desconto calculado sobre o subtotal). O CTA 'cart-checkout-cta' (linhas 347-364) nao abre checkout de e-commerce: navega para /orcamentos/novo passando itens, cupom e desconto como estado — ou seja, a decisao de negocio foi tomada (sem checkout estilo loja; o fluxo e orcamento B2B com cupom aplicado).
