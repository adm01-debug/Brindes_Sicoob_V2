# FE-180 — Registro de feature flags inteiro órfão

- Origem: 18. Feature flags e variáveis de ambiente (Frontend núcleo)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: M
- Impacto no negocio: não há como ligar ou desligar funcionalidades por cooperativa ou piloto sem novo deploy.

## Estado real conferido

Decisão aplicada no PR #548 (ADM-19): flags com efeito real vivem em system-features.ts, lidas de system_settings (fonte remota). O registro legado feature-flags.ts foi mantido de propósito como inventário documentado (comentário explícito no topo do arquivo), sem importador em runtime. __ENABLE_DEMO_PAGES__ está documentado em dois docs de auditoria.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): A decisão foi tomada e aplicada: flags que valem algo migraram para src/lib/system-features.ts (SYSTEM_FEATURES), lidas de system_settings — fonte remota — via SystemFeaturesContext, entregue no PR #548 (commit f33a18298, ADM-19, 'feature flags com efeito real no carrinho e na newsletter'). O registro legado src/lib/feature-flags.ts foi mantido de propósito, sem importador em runtime, com comentário explicando a decisão ('Regra: flag que vale alguma coisa entra em SYSTEM_FEATURES... Nada novo deve ser ligado por default escrito no código', feature-flags.ts:1-16) — ou seja, a escolha 'usar com fonte remota' foi feita para o registro novo, e o antigo foi preservado como inventário documentado, não removido às escuras. __ENABLE_DEMO_PAGES__ está documentado em docs/execucao/lacunas-funcionalidades-2026-10-11/05-frontend-nucleo.md:855 e docs/RECUPERACAO/reauditoria.md:648.
