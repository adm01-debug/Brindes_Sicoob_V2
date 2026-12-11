# DOC-25 — Inteligência de mercado: limpeza diária do cache e validação Zod

- Origem: Tema B — docs/FUNCIONALIDADES_E_FERRAMENTAS.md (inventário) (Documentação funcional)
- Status auditoria: PARCIAL | Prioridade: P3 | Esforco: P
- Impacto no negocio: resolvido o crescimento sem limite; a validação Zod da entrada continua faltando.

## Estado real conferido (09/12/2026)

PARCIAL. O cron de limpeza está feito — ver `DB-37` (mesmo gap, mesma correção:
`20261209260000_expurgo_cache_insights_ia.sql`). O schema Zod da entrada de
`market-intelligence-insights` não foi tocado nesta sessão.

## O que falta (auditoria)

schema Zod da entrada de `market-intelligence-insights/index.ts`.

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
