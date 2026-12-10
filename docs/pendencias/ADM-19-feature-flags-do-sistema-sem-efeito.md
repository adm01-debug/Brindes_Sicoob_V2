# ADM-19 — Feature flags do sistema sem efeito

- Origem: Usuários, papéis e segurança (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: M
- Impacto no negocio: nenhum. O catálogo de flags foi reduzido a 2 (carrinho, newsletter) — o próprio código
  documenta que "Validação de Verbas (PAC)" não ficou como toggle.

## Estado real conferido (09/12/2026)

IMPLEMENTADO. `src/lib/system-features.ts` concentra o catálogo (`SYSTEM_FEATURES`) e a leitura
(`resolveFeatureState`, `resolveFeatureAccess`, com suporte a papel e rollout canário). Lido de verdade em
`SidebarReorganized.tsx` (esconde o item de newsletter), `AdminNewsletterPage.tsx`
(`useSystemFeature('feature_marketing_newsletter')`), `CartHeaderButton.tsx`, `SellerCartContext.tsx` e
`MainLayout.tsx`, via `SystemFeaturesContext.tsx`. `SystemFeatureToggles.tsx` (painel admin) tem comentário
próprio citando ADM-19 e grava em `system_settings`, com `.select()` no update para não dar falso "ok"
quando a chave não existe (era exatamente o defeito que esta ficha descrevia).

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
- FECHADO em 09/12/2026: implementação completa já em `main`, ficha não refletia.
