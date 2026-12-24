# PLC-20 — Painel de dívida técnica com tendência semanal

- Origem: B. Qualidade de código e testes (Planos de melhorias e correções)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: P
- Impacto no negocio: não há como ver se a qualidade melhora ou piora.

## Estado real conferido

PARCIALMENTE PRONTO ANTES.

- As metricas **ja sao medidas**, mas dispersas: `scripts/check-typecheck-baseline.mjs`,
  `scripts/check-eslint-baseline.mjs`, `scripts/coverage-baseline.json`,
  `scripts/db/migration-ledger-baseline.json` (migrations pendentes) e o inventario semanal
  (`.github/workflows/inventario-estado-semanal.yml`, `inventario/estado/*.json`).
- **Nao havia serie historica nem tela**: cada check comparava com um numero fixo no arquivo e
  ninguem via se a qualidade melhorou ou piorou entre semanas. Era exatamente a lacuna da ficha.

## O que foi entregue

- **Banco** (`supabase/migrations/20261224203000_plc20_divida_tecnica_semanal.sql`):
  `sicoob_technical_debt_snapshots` com `UNIQUE (semana, metrica)` — refazer a mesma semana
  substitui, nao duplica. `semana` e a segunda-feira em UTC. RLS: leitura para admin/gerente,
  escrita apenas admin; `service_role` pode alimentar pelo worker de inventario.
- **Servico** (`src/services/sicoob/technicalDebtService.ts`): catalogo das 6 metricas com o sentido
  de cada uma (`menorMelhor`), `semanaDe()`, `classificarTendencia()` e `montarSeries()`. A
  matematica e pura, sem Supabase, para ser testavel.
- **Tela** (`/admin/divida-tecnica`): uma linha por metrica com valor atual, valor anterior, a
  variacao, um sparkline em SVG (sem biblioteca de grafico nova) e o selo Melhorou/Piorou/Estavel.
  Formulario para registrar a semana corrente.
- Rota em `src/routes/config/admin.ts`, item no menu lateral e entrada na
  `src/lib/rbac/route-matrix.ts` (`AdminRoute`, `admin`, `mfaAal2`, categoria `ops`).

## O que NAO foi coberto

- **A coleta nao e automatica.** O registro da semana e manual na tela; ligar o CI para gravar
  direto exige mudar `.github/workflows/` (regra 8) e um secret de escrita, por isso ficou de fora.
- As metas por metrica existem na coluna `meta` mas nenhuma tela as define ainda.
- Sem alerta quando uma metrica piora duas semanas seguidas.

## Camadas afetadas

- Migration nova; `src/services/sicoob/technicalDebtService.ts`;
  `src/pages/admin/AdminDividaTecnicaPage.tsx`; rota, menu e matriz RBAC.

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- Tela nova no admin, sem alterar telas existentes.
- Nenhum check de CI passa a depender da tabela — o painel observa, nao bloqueia merge.

## Dependencias

- `has_role` (ja existente) para as policies.

## Criterio de aceite

- Tela mostra as 6 metricas com tendencia a partir da segunda semana registrada.
- Registrar duas vezes a mesma semana nao cria linha duplicada.
- 11 testes de `semanaDe`, `classificarTendencia` e `montarSeries` verdes.

## Estado final

- IMPLEMENTADO (codigo) — **NAO VERIFICADO EM BANCO/UI**: sem credencial do Supabase nesta sessao, a
  migration nao foi aplicada e a tela nunca foi aberta com dados reais. Verificado:
  `tsc --noEmit` limpo, `eslint` 0 erros, 11/11 testes, `check-migration-safety`,
  `check-sql-dialect`, `check-route-ref-usage`, `check-route-error-element` e
  `check-readonly-mode` verdes.
