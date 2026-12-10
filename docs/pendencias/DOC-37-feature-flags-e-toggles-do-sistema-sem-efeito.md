# DOC-37 — Feature flags e toggles do sistema sem efeito

- Origem: Tema E — Observabilidade, SLO, SLA, DR, Go-Live, flags (Documentação funcional)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: o administrador "desliga" a validação de verba e nada muda, ou acha que mudou.

## Estado real conferido

`src/lib/system-features.ts` é a fonte única de flags, lida de `system_settings`. As duas flags do catálogo atual (`feature_cart_system`, `feature_marketing_newsletter`) estão conectadas a pontos de decisão reais (montagem do Provider de carrinho/botão do carrinho; visibilidade de menu e gate da página de newsletter). O registro antigo sem efeito foi mantido só como histórico documentado, não como caminho de execução.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): O registro legado sem efeito (`src/lib/feature-flags.ts`) foi explicitamente substituído: comentário no próprio arquivo diz "Nenhuma das funções tinha importador, então nada aqui estava valendo em runtime" e aponta para a fonte única nova, `src/lib/system-features.ts`. As duas flags que sobraram no catálogo novo (`feature_cart_system`, `feature_marketing_newsletter`) estão de fato ligadas a pontos de decisão reais: `feature_cart_system` em src/components/layout/MainLayout.tsx:79 ("carrinhoLigado") e src/components/cart/CartHeaderButton.tsx:99,124 (Provider não monta/botão não aparece quando desligado); `feature_marketing_newsletter` em src/components/layout/SidebarReorganized.tsx:717 (esconde item de menu) e src/pages/admin/AdminNewsletterPage.tsx:31 (gate da própria página). A flag de "Validação de Verbas" citada como exemplo no gap não existe mais no catálogo atual — foi removida, não mantida sem efeito.
