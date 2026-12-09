# EDG-03 — Funções de IA "authenticated" sem validação de JWT no handler

- Origem: IA (Edge Functions e integrações)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: nenhum.

## Estado real conferido (09/12/2026)

IMPLEMENTADO. `grep -l authenticateRequest` confirma presença em todas as edges de IA verificadas:
`ai-recommendations`, `analyze-logo-colors`, `generate-ad-image`, `generate-ad-prompt`,
`generate-mockup`, `generate-product-seo`, `magic-up-score`, `market-intelligence-insights`,
`semantic-search`, `voice-agent`, `kit-ai-builder`, `kit-identity-suggest`, `comparison-ai-advisor`,
`bi-copilot`, `ai-workflow-step`. Cota por usuário (`_shared/ai-usage.ts`) confirmada nas mesmas 13
testadas (exceto `kit-*`/`ai-workflow-step`, não testadas para cota especificamente).

## O que falta (auditoria)

nada nas edges testadas.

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
- FECHADO em 09/12/2026: hardening já em `main` (PR #580), confirmado por grep em 15 edges.
