# EDG-04 — `generate-mockup-nanobanana` mantida como fonte morta

- Origem: IA (Edge Functions e integrações)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: nenhum para o cliente; ruído de inventário.

## Estado real conferido

A função está marcada `runtime: "source-only"` em `supabase/functions/_shared/edge-authz-manifest.ts:199`, com rationale explícito ('fonte preservada, fora do runtime') e não consta no allowlist de deploy (`deploy-sicoob-functions.yml`). Essa é exatamente a opção B pedida pelo doc ('marcar source-only'), já aplicada.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): supabase/functions/_shared/edge-authz-manifest.ts:199 marca `"generate-mockup-nanobanana": { ..., rationale: "Stub 410 legado consolidado em generate-mockup; fonte preservada, fora do runtime", runtime: "source-only" }`. Não está em .github/workflows/deploy-sicoob-functions.yml (não é publicada). inventario/estado/edges.json (gerado 07/12/2026) ainda a lista em `sem_chamador_no_repo`, consistente com ser source-only. Exatamente a opção 'marcar source-only' pedida pelo doc.
