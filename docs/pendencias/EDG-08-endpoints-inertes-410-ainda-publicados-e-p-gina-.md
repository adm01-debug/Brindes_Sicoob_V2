# EDG-08 — Endpoints inertes (410) ainda publicados e página morta chamando um deles

- Origem: Catálogo / bridge (Edge Functions e integrações)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: vagas de função ocupadas por endpoints que só dizem "desativado".

## Estado real conferido

As 3 rotas inertes (quote-public-view, product-webhook, cleanup-novelties) foram despublicadas em 01/12/2026, marcadas `runtime: "source-only"` no manifesto (`edge-authz-manifest.ts:61,107,112`) e removidas do allowlist de deploy. `PublicQuoteApprovalPage` e `usePublicQuoteApproval` não existem mais em `src/`.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): supabase/functions/_shared/edge-authz-manifest.ts:61,107,112 marca quote-public-view, product-webhook e cleanup-novelties como `runtime: "source-only"` com rationale 'despublicado em 01/12'. Nenhuma das 3 está em .github/workflows/deploy-sicoob-functions.yml. `grep -rn "PublicQuoteApprovalPage|usePublicQuoteApproval" src/` não retorna nada — página e hook já foram apagados.
