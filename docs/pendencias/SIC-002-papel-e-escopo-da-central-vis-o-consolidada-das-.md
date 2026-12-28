# SIC-002 — Papel e escopo da Central (visão consolidada das Singulares)

- Origem: 1. Cadastro de cooperativa/organização e hierarquia Central→Singular→PA (Fluxos Sicoob)
- Status auditoria: NAO_INICIADA | Prioridade: P2 | Esforco: G
- Impacto no negocio: a Central não acompanha as compras das suas Singulares; qualquer visão regional depende de um admin da Promo.
- Situação: **PRONTO** (2026-12-31)

## Estado real conferido

Existia `sicoob_centrais` (`id, name, code, region`) e `cooperativas.central_id`, mas nenhum vínculo
entre usuário e Central. O papel da Central só era possível dando `admin` global — que abre o sistema inteiro.

## O que foi entregue

| Requisito da auditoria | Entrega |
|---|---|
| Vínculo Central↔usuário com autorização explícita | tabela `sicoob_central_members` (`central_id`, `user_id`, `escopo`, `granted_by/at`, `revoked_at/by`), índice único parcial só para vínculo ativo |
| Papel | valor `central` em `app_role` + helpers `sicoob_current_actor_is_central()`, `sicoob_central_ids_of(uuid)`, `sicoob_actor_manages_central(uuid, uuid)` |
| RLS de leitura agregada | `sicoob_central_panel(central_id, de, ate)` devolve totais **por Singular** — nunca desce a PA nem a pessoa |
| Dashboard consolidado | `src/pages/sicoob/CentralPanelPage.tsx`, rota `/central/painel` |
| Testes de negação | `tests/services/sicoobCentralService.test.ts` (4 casos) + regras de RLS + delete negado |

### Comportamento decidido

- **Acesso nunca é herdado do papel global.** Só quem tem linha ativa em `sicoob_central_members` enxerga a Central,
  mesmo sendo `admin` de outro escopo. Isso impede o "admin vira Central por acidente".
- **Revogar, não apagar.** `DELETE` é negado por policy (`USING (false)`); `sicoob_revoke_central_member` marca
  `revoked_at`/`revoked_by`, preservando o histórico de quem teve acesso e quando.
- **Concessão e revogação exigem admin da Promo ou gestor da própria Central** (`sicoob_actor_manages_central`).
- **O painel é agregado por definição:** agrupa `sicoob_orders` por `cooperative_id` das Singular de
  `cooperativas.central_id`, somando só pedidos aprovados (`manager_approved`, `sent_to_logistic`, `delivered`,
  `completed`). Nenhum nome de PA, nenhum nome de pessoa.

### Camadas afetadas

- `supabase/migrations/20261231220000_sic002_papel_e_escopo_da_central.sql` (297 linhas)
- `src/services/sicoobCentralService.ts`, `src/hooks/sicoob/useCentral.ts`
- `src/pages/sicoob/CentralPanelPage.tsx`
- Rotas: `sicoob-rbac.ts`, `route-matrix.ts`, `role-policy.ts`, `SidebarReorganized.tsx`, `PersistentBreadcrumbs.tsx`

## Criterio de aceite

- [x] Central vê consolidado das suas Singulares sem papel global
- [x] Nenhum dado por PA ou pessoa no painel
- [x] Vínculo explícito, revogável e auditável
- [x] Concessão/revogação restrita a admin ou gestor da Central
- [ ] **NÃO VERIFICADO:** migration não aplicada em produção (sem credencial Supabase nesta sessão)

## Estado final

- PRONTO na branch `copilot/chore-stub5-241223-2000` (PR #1235, bloqueada por regra 8 — migration).

### Achado de 23/12 (recuperado da branch `copilot/fix-sic002-sic056-231223-1200`, PR #1212)

A migration `20261222210000_sic002_papel_central.sql` (que cria `get_user_central_id`,
`vincular_usuario_central` e `central_visao_consolidada`) **já está na `main`**, mas nunca foi registrada
no `TARGETS` de `scripts/db/apply-sicoob-migrations.mjs` — portanto jamais chegou a produção. As três
funções existiam só no repositório.

Corrigido nesta entrega: `TARGETS` passou de 267 para 270 migrations, registrando
`20261222203000` (SIC-056), `20261222210000` (SIC-002 original) e `20261231220000` (esta entrega), e o
allowlist de runtime refs ganhou as cinco funções ainda não aplicadas.

O service e a página da PR #1212 (`central_visao_consolidada`, rota `/central`) foram descartados em favor
desta entrega, por serem incompatíveis entre si e por esta cobrir o escopo inteiro (vínculo explícito,
revogação auditável, concessão restrita, painel agregado). A correção de join daquela PR — `cooperativas`
não tem auto-referência por `singular_id` — foi conferida: a migration desta entrega já não usa esse filtro.
