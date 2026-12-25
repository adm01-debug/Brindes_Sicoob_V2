# QA-48 — Scripts npm quebrados ou ilusórios

- Origem: I. Scripts npm (Testes, CI e infraestrutura)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: P
- Impacto no negocio: comandos documentados dão falso positivo.

## Estado real conferido

CONFERIDO NO CODIGO

## O que falta (auditoria)

corrigir ou remover.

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

- **PRONTO (23/12/2026).** Medido de verdade: **22 scripts `check:*` rodados um a um**, e os 75 scripts que
  chamam arquivo `.mjs`/`.cjs`/`.js` conferidos contra o disco.

| Verificacao | Resultado |
|---|---|
| Script aponta para arquivo inexistente | **0** entre os 75 |
| `check:*` que passam | 17 de 22 |
| Falham por falta de credencial no ambiente local | 3 (`check:edge-publicado`, `check:edge-health`, `check:live-api-inventory`, `check:migrations-manifest`) — exigem `SUPABASE_ACCESS_TOKEN`/`SUPABASE_DB_URL`, e a mensagem diz isso |
| **Falhavam por defeito real** | **2 — consertados agora** |

Os dois defeitos reais:

1. `check:routes-map` — `docs/ROUTES.md` estava desatualizado (161 rotas em 8 arquivos). Regerado com
   `node scripts/generate-routes-map.mjs`; o gate passou a responder "esta atualizado".
2. `check:sicoob-colors` — tres cores hardcoded violando o design system:
   - `src/components/sicoob/campaigns/CampaignClosingCard.tsx:64` `text-emerald-600` -> `text-success`
   - `src/components/sicoob/campaigns/CampaignClosingCard.tsx:66` `text-amber-600` -> `text-warning-foreground dark:text-warning`
   - `src/components/sicoob/orders/OrderRevisionCard.tsx:59` `text-emerald-600` -> `text-success`

   Os tokens escolhidos sao os que o resto dos componentes Sicoob ja usa (`SLABadge.tsx:90`,
   `OrderProductionReadiness.tsx:80`, `LogisticsCommandCenter.tsx:100`) — nada de token inventado.

**Por que isso importa:** os dois gates ja rodavam no `ci.yml` (`:162-166`), entao a `main` estava vermelha
nessas duas verificacoes. O conserto nao e cosmetico: e o que faz a CI ficar verde para todo mundo.

Verificacao: `npm run check:sicoob-colors` -> "Nenhuma cor hardcoded encontrada nos diretorios Sicoob";
`npm run check:routes-map` -> "esta atualizado (161 rotas)"; `tsc --noEmit` -> 0 erros.
