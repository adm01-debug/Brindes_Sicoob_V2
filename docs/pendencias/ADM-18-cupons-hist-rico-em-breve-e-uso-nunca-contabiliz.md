# ADM-18 — Cupons: histórico "em breve" e uso nunca contabilizado

- Origem: Usuários, papéis e segurança (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: M
- Impacto no negocio: o limite de uso do cupom nunca é atingido, então um cupom limitado vale infinitas vezes.

## Estado real conferido

O gap foi corrigido: existe a tabela `coupon_redemptions` e a RPC `redeem_coupon` (migrations 20261207120000 e 20261209230000) que incrementa o uso atomicamente ao resgatar, chamada em src/components/cart/CouponInput.tsx. A aba de historico (CouponRedemptionsPanel.tsx) agora le `coupon_redemptions` de verdade, com comentario no codigo citando 'ADM-18' como referencia da correcao.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): src/components/admin/CouponRedemptionsPanel.tsx:1-6 tem comentario explicito citando 'ADM-18' e descrevendo a correcao: a aba antes mostrava 'Em breve' e `usage_count` nunca era incrementado; agora os resgates vem da tabela `coupon_redemptions`, gravados pela RPC `redeem_coupon` (migrations supabase/migrations/20261207120000_cupom_resgate_atomico.sql e 20261209230000_redeem_coupon_revoga_execute_de_public.sql). O painel consulta `coupon_redemptions` com filtro de busca (linhas 46-60) e `redeem_coupon` e chamada em src/components/cart/CouponInput.tsx.
