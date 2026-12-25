# SIC-027 — Remanejamento de verba entre PAs

- Origem: 3. Verba/orçamento por PA e competência (Fluxos Sicoob)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: M
- Impacto no negocio: um PA sem saldo trava o pedido mesmo que outro PA tenha sobra.

## Estado real conferido

CONFIRMADO NAO IMPLEMENTADO antes desta entrega. `grep -rn "transfer_verba\|remanej"`
em `supabase/migrations` e `supabase/functions`: 0 ocorrencias de remanejamento.
A unica mencao era o texto de `src/components/sicoob/orders/OrderBudgetIntelligence.tsx`
("... excede o saldo. Sera necessaria aprovacao da Singular ou remanejamento."),
sem nenhuma acao por tras — o gerente do PA nao tinha como destravar o pedido.

Infra reutilizada (nao foi recriada):
- `public.pa_budgets` com `verba_planejada`/`verba_reservada`/`verba_comprometida`/`verba_consumida`
  e `fechada_em` — `20261122120000_pa_budget_full_lifecycle.sql`
- trilha do ajuste por trigger `registrar_ajuste_verba_pa` — `20261207390000_sic021_...sql`
- teto por competencia da cooperativa — `20261126170000_cooperativa_budget_ceiling.sql`
- `user_can_access_pa`, `is_gerente_pa`, `is_admin`

## O que foi entregue

### Banco — `supabase/migrations/20261225090000_sic027_remanejamento_de_verba_entre_pas.sql`
- tabela `public.sis027_remanejamentos` (cooperativa, competencia, origem, destino, valor,
  saldo de origem **e de destino antes** da operacao, motivo, ator, e as duas linhas de
  `pa_budget_adjustments` ligadas por FK). RLS de leitura por `user_can_access_pa`;
  escrita só `service_role` — não existe caminho de escrita direta.
- `public._sis027_saldo_livre_pa(pa, ano, mes)` — mesma conta de `usePaBudget.ts`
  (planejado − reservado − comprometido − consumido), `SECURITY DEFINER` com ACL fechada.
- `public.remanejar_verba_pa(origem, destino, ano, mes, valor, motivo)` `SECURITY DEFINER`:
  trava os dois PAs em ordem estável de id (evita deadlock entre A→B e B→A), exige
  mesma cooperativa, PAs ativos, verbas abertas (`fechada_em IS NULL`), valor ≤ saldo livre
  da origem; exige gerente de um dos PAs ou admin; grava as duas edições de verba (o trigger
  de SIC-021 registra ator e valor anterior em cada uma) e a linha em `sis027_remanejamentos`.

**Decisão de projeto:** remanejamento é edição das duas verbas, não saldo virtual. Assim o
teto da cooperativa continua sendo cobrado (`_trava_competencia_da_cooperativa`) e a soma
das verbas nunca fecha errada; e só o saldo **livre** pode sair, então nenhum pedido já
reservado fica sem lastro.

### Aplicação
- `src/hooks/sicoob/useRemanejamentoVerba.ts` — `usePasDaCooperativa`,
  `useRemanejamentosDaCooperativa`, `useRemanejarVerba` (chama a RPC e invalida
  `sis027` + `pa_budget`), `validarRemanejamento` (validação local), `competenciaAtual`
  (fuso America/Sao_Paulo)
- `src/pages/admin/AdminRemanejamentoVerbaPage.tsx` — cooperativa, competência, origem,
  destino, valor, motivo, histórico das últimas 50 operações; estados de carregando/erro/vazio
  e aviso quando a cooperativa não tem 2 PAs ativos
- rota `/admin/remanejamento-verba` em `src/routes/config/admin.ts` + RBAC em
  `src/lib/rbac/route-matrix.ts` (`AdminRoute`, `admin`, `mfaAal2: true`)
- **a ação que faltava:** `OrderBudgetIntelligence` ganhou `remanejamentoHref`; no estado
  "Consumo acima do saldo" aparece o link "Remanejar verba de outro PA". Ligado no
  `OrderDetailPage` e no `PADashboardPage`.

### Testes
- `tests/lib/remanejamento-verba.test.ts` — 7/7 verde (validação local e competência no fuso).

## O que NAO foi coberto

- **Fluxo de aprovação do remanejamento.** Hoje quem remaneja é gerente do PA ou admin; não
  existe pedido de remanejamento submetido a segunda assinatura. A auditoria falava em "alçada":
  ela é aplicada como permissão (gerente/admin da mesma Singular), não como workflow.
- **Remanejamento retroativo / entre competências** — a RPC exige as duas verbas da mesma
  competência.
- **Devolução automática do saldo remanejado** se o pedido for cancelado depois: o valor
  fica no PA de destino até alguém remanejar de volta (a operação inversa existe e é trilhada).
- Nenhum dado mock foi criado.

## Camadas afetadas

- banco (tabela + 2 funções), hooks, página admin, roteamento, RBAC, card de verba do pedido

## Regras de negocio

- Só se move saldo **livre** (planejado − reservado − comprometido − consumido)
- Origem e destino na mesma cooperativa, ativos, com verba aberta na competência
- Quem move: gerente de um dos PAs ou admin; gestor de compras usa `salvar_verba_pa` diretamente
- Todo remanejamento tem motivo, autor e os dois saldos anteriores registrados

## Raio de impacto

- nenhuma coluna nova em `pa_budgets`; nenhum backfill
- `OrderBudgetIntelligence` só ganhou um link opcional — sem `remanejamentoHref` o componente
  se comporta exatamente como antes

## Dependencias

- SIC-021 (trilha do ajuste por trigger) e o teto de verba por cooperativa — já na main

## Criterio de aceite

- [x] RPC de transferência entre PAs da mesma Singular, com alçada e trilha
- [x] saldo livre conferido dos dois lados
- [x] tela admin com histórico
- [x] ação visível no pedido que estoura o saldo
- [x] rota registrada e matriz RBAC atualizada
- [x] testes de validação local
- [ ] migration aplicada em produção — **NÃO VERIFICADO** (sem credencial Supabase nesta sessão)

## Estado final

- PRONTO (código) — migration pendente de aplicação.
- `npx tsc --noEmit -p tsconfig.app.json` limpo
- `npx eslint` nos arquivos tocados: 0 erros (só warning herdado `sonarjs/no-duplicate-string`)
- `node scripts/check-sql-dialect.mjs`, `check-migration-safety.mjs`, `check-migration-immutability.mjs` → todos verdes
- `node scripts/check-route-ref-usage.mjs` e `check-route-error-element.mjs` → verdes
- `npx vitest run tests/lib/remanejamento-verba.test.ts` → 7/7
- NÃO VERIFICADO: `remanejar_verba_pa` nunca executada contra Postgres real; a página admin
  nunca foi aberta num navegador autenticado.
