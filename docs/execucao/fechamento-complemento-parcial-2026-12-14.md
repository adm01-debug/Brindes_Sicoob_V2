# Fechamento dos 7 itens PARCIAL/BLOQUEADA do complemento — 14/12/2026

Medido contra `origin/main` `88742ea9c` e contra o banco de produção `cfmzkthhgliqelozlmwu`.
Escopo: os 7 itens do `indice-lacunas-complemento.csv` que ainda não tinham veredito medido
(`ADM-05`, `ADM-09`, `DOC-06`, `DOC-54`, `QA-16`, `SIC-013`, `SIC-015`).

## Resultado por item

| Item | Status anterior | Veredito medido | Prova |
| --- | --- | --- | --- |
| ADM-05 | PARCIAL | **RESOLVIDO** (nesta PR) | 4 de 4 telas registradas e com CRUD; aba por rota já existia; contagem de PAs por Singular implementada agora |
| ADM-09 | NAO_INICIADA | **RESOLVIDO** (por outro agente) | `GestorAuditPage.tsx:204,206` monta `BudgetAuditCard` e `SettlementAuditCard`; `useFullScopeGrants.ts:57` lê `v_full_scope_grants` |
| DOC-06 | BLOQUEADA_EXTERNA | **BLOQUEADA_EXTERNA** (confirmado) | `supabase/config.toml` só tem blocos `[functions.*]`; `[auth]` é configuração do projeto hospedado, fora do repositório |
| DOC-54 | DOC_DIVERGENTE | **RESOLVIDO** (por outro agente) | `order-workflow.md` medido em 13/12/2026; tabela de transições confere com `src/constants/orders.ts:42-45`; referências a testes inexistentes já removidas nas linhas 67-68 |
| QA-16 | BLOQUEADA_EXTERNA | **BLOQUEADA_EXTERNA** (confirmado) | requer contas de homologação por papel + secrets no GitHub; nenhuma persona provisionada |
| SIC-013 | PARCIAL | **PARCIAL** (confirmado, exige DDL) | duas fontes reais: `profiles.role` e `user_roles.role`; vínculo em `profiles.pa_id` |
| SIC-015 | NAO_INICIADA | **NAO_INICIADA** (exige DDL + UI) | não existe tabela de vínculos múltiplos; `v_sicoob_hierarchy` só resolve a hierarquia central→singular→PA |

## ADM-05 — o que faltava e o que foi feito

O item listava quatro pendências. Três já estavam resolvidas na `main`:

1. **Abrir a aba conforme a rota** — `SicoobManagementPage.tsx:27-40` mantém a aba viva em `?aba=`,
   validando o valor contra a lista `ABAS` (linha 14).
2. **CRUD de Centrais** — `AdminCentraisPage.tsx:50,68,72,88` faz select, update, insert e delete em
   `sicoob_centrais`; rota em `routes/config/admin.ts:49-52`.
3. **Parceiros** — é `cooperativas_parceiras` (`AdminCooperativasPage.tsx:30-59`, CRUD completo),
   não uma entidade nova.
4. **Permissão de edição para admin** — todas as rotas de `adminRoutes` são montadas dentro de
   `<AdminRoute />` (`App.tsx:140-142`).

A única pendência real era **contar PAs por Singular**. `AdminPAsPage.tsx:33` já lia
`postos_atendimento`, mas a tela de Singulares não mostrava a contagem — e a tabela legada
`pa_singularidades` está vazia (0 linhas) e não é usada por nenhum arquivo de `src/`.

Implementado em `AdminSingularesPage.tsx`: a consulta de `postos_atendimento` entrou no `Promise.all`
do `fetchData`, a contagem é agregada por `cooperativa_id` e exposta na coluna **PAs**, com link para
`/admin/pas`. Singular sem PA mostra "nenhum PA" em vez de zero.

## SIC-013 / SIC-015 — por que não foram implementados aqui

Os dois exigem a mesma peça: uma tabela de vínculo única
(usuário × cooperativa × PA × papel × vigência) com migração de dados a partir de `profiles.pa_id`,
`profiles.role` e `user_roles.role`. Isso é DDL em produção, então entra como migration em PR
própria, com o dono avisado — não junto de um ajuste de tela.

O modelo atual, medido no banco:

- `profiles.pa_id` — vínculo do usuário com um PA;
- `profiles.role` e `user_roles.role` — duas fontes de papel, sem constraint que as mantenha iguais;
- `v_sicoob_hierarchy` — central → singular (`cooperativas`) → PA (`postos_atendimento`), com
  `security_invoker=on` desde `20261118130200_restore_view_invoker_and_notification_scope.sql`.

## Validação desta PR

- `npx tsc --noEmit -p tsconfig.app.json` — sem erros.
- `npx eslint src/pages/admin/AdminSingularesPage.tsx` — 0 erros (2 avisos `max-lines-per-function`
  pré-existentes no arquivo).
- Contagem derivada de `postos_atendimento.cooperativa_id`, mesma tabela que `/admin/pas` já usa.
