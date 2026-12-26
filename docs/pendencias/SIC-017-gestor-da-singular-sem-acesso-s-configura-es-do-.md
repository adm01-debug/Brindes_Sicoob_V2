# SIC-017 — Gestor da Singular sem acesso às configurações do próprio escopo

- Origem: 2. Usuários e papéis (Fluxos Sicoob)
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: M
- Impacto no negocio: a Singular não distribui verba entre seus PAs nem delega aprovações sem chamar a Promo.

## Estado real conferido

PARCIAL ? delega??es PRONTAS; `/gestor/verbas` e `/gestor/alertas` N?O existem.

PRONTO:
- `/gestor/delegacoes` ? `src/pages/sicoob/GestorDelegationsPage.tsx` ("GestorDelegationsPage", allowList MANAGERS em `role-policy.ts` SICOOB_ROUTE_ACCESS; rota em `sicoob-rbac.ts`; itens de delegar/revogar com escopo da unidade). Aprova??es tamb?m existem: `/gestor/aprovacoes` (PA_ROLES).
- `/gestor` (MANAGERS), `/gestor/orcamentos` (MANAGERS), `/gestor/compras` (MANAGERS), `/gestor/convites` (MANAGERS), `/gestor/agregados` (PA_ROLES), `/gestor/auditoria` (MANAGERS).

FALTA:
- `/gestor/verbas` ? N?O EXISTE. Verbas vivem em `/admin/verbas` (AdminVerbasPage, allowList exclusiva admin; `role-policy.ts` n?o tem `/gestor/verbas`). O GestorDashboardPage linka para `/admin/verbas` (fora do escopo da Singular ? gestor sem `admin` cai em 403). SIC ? o impacto exato: Singular n?o distribui verba entre seus PAs.
- `/gestor/alertas` ? N?O EXISTE. N?o h? rota girar alertas no escopo gestor (alertas atuais: estoque `/inventario`, incidentes `/admin/conexoes`, telemetria `/admin/telemetria`, notifica??es em settings). Sem rota dedicada de alertas da Singular.

## O que falta (auditoria)

UI — rotas `/gestor/verbas`, `/gestor/delegacoes`, `/gestor/alertas` restritas ao escopo da Singular.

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

- Status sincronizado com `docs/execucao/lacunas-funcionalidades-2026-10-11/indice-lacunas.csv` (fonte unica): `RESOLVIDO`, veredito `RESOLVIDO`.

## Fechamento (2026-12-26)

**A ficha estava errada: as duas rotas existem desde a PR #468** (`269e7afa7`, "telas de verbas e
alertas para o gestor da Singular (SIC-017)").

- `/gestor/verbas` → `src/pages/sicoob/GestorBudgetsPage.tsx`, registrada em `src/routes/config/sicoob-rbac.ts:26`,
  allowlist `BUDGET_AUTHORITY` em `src/lib/access/role-policy.ts:44`. Entrega `CooperativaCeilingCard` +
  `BudgetsTab` dentro de `MfaGate` (distribuir verba exige reautenticação).
- `/gestor/alertas` → `src/pages/sicoob/GestorAlertsPage.tsx`, rota em `sicoob-rbac.ts:28`, allowlist
  `MANAGERS` em `role-policy.ts:50`. Entrega `NotificationSettingsTab` em modo `readOnly` — o gestor vê os
  canais de aviso da unidade, mas não os altera.
- Ligadas de ponta a ponta: menu `SidebarReorganized.tsx:124` e `:136`, breadcrumbs
  `PersistentBreadcrumbs.tsx:46/48`, painel `GestorDashboardPage.tsx:283` (linka `/gestor/verbas`, não
  mais `/admin/verbas`).

**O que faltava de verdade:** nenhum teste travava isso — a ficha continuou dizendo "NÃO EXISTE" por
meses. Criado `tests/components/sicoob/gestorVerbasEAlertas.test.tsx` com 6 casos (rotas, escopo por papel,
MFA em verbas, alertas somente leitura, link do painel, menu).

**Evidência:** 6/6. Prova negativa: removendo a rota `/gestor/alertas` do RBAC, **1 falha**. Restaurado → 6/6.

**Residual:** `/gestor/alertas` reusa a tela de notificações em modo leitura; alertas operacionais de
estoque/incidentes continuam em `/inventario` e `/admin/conexoes`. Se o dono quiser uma caixa de alertas
unificada da Singular, é outro item (não estava no critério desta ficha).
