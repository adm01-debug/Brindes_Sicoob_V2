# PLC-50 — RPCs e tabelas prontas sem nenhuma tela

**Status:** PRONTO
**Prioridade:** P2
**Camada:** frontend + banco

## Auditoria original

"um relatório de desempenho das cooperativas já modelado no banco não chega ao
gestor". Ação: "tela de relatório de performance Sicoob, trilha
`quote_audit_logs` e gestão de políticas de aprovação, ou retirada formal".

## Os três itens existem, estão montados e roteados

### A) Relatório de desempenho / KPIs

- `src/pages/sicoob/reports/SicoobKpiPage.tsx` (565 linhas) — consulta real em
  `sicoob_order_items` (`:59`) e `sicoob_order_history` (`:69`), filtro de
  período e exportação CSV (`:173` `exportKpiStats`);
- `src/pages/sicoob/reports/SicoobReportsPage.tsx` (684 linhas) — consulta
  `pa_budgets` (`:69`) e `sicoob_orders` (`:170`), extratos em PDF (`:242`);
- rotas registradas em `src/routes/config/sicoob-rbac.ts:44-45`
  (`/relatorios/sicoob`, `/kpis/sicoob`), agregadas em `sicoob.ts:7` e aplicadas
  em `App.tsx:41`;
- RBAC: `src/lib/rbac/route-matrix.ts:208-209` (guard `SicoobRoute`, papel
  `gestor_compras`) e `src/lib/access/role-policy.ts:55-56` (`MANAGERS`);
- entrada na UI: `SidebarReorganized.tsx:291-292` ("Relatórios SICOOB",
  "Analytics SICOOB") e busca global `commandActions.tsx:186-187`;
- link cruzado a partir dos dashboards: `PADashboardPage.tsx:251` e
  `GestorDashboardPage.tsx:290`.

### B) Trilha `quote_audit_logs`

- `src/hooks/useQuoteAccessLog.ts:56` consulta a tabela, e
  `registrarAcessoOrcamento` grava o evento de acesso;
- `src/components/quotes/QuoteAccessLogCard.tsx:86` monta o hook, com
  carregamento, erro e recarregar;
- a tela existe: `QuoteViewPage.tsx:30,175` renderiza `<QuoteAccessLogCard>`
  junto do histórico de versões e dos comentários.

### C) Gestão de políticas de aprovação

- `src/pages/admin/sicoob/tabs/ApprovalPolicyTab.tsx` — publicar versão,
  encerrar vigente e histórico;
- `src/pages/admin/sicoob/tabs/PolicyExceptionsCard.tsx` — exceções por escopo;
- serviço em `src/services/sicoob/approvalPolicyService.ts`, regras em
  `src/lib/sicoob/policyExceptions.ts`;
- montado em `SicoobManagementPage.tsx:11,109`.

## Defeito encontrado e corrigido nesta passagem

O botão **"Encerrar"** existia e era clicável, mas não fazia efeito visível: o
clique guardava o escopo em `closeScope` (`ApprovalPolicyTab.tsx:505`) e
**nenhum diálogo lia esse estado** — só era declarado, setado e repassado entre
componentes. Como encerrar a política vigente devolve o escopo ao padrão global
(afrouxa a alçada dos próximos pedidos), a ação precisa de confirmação.

Implementado `ClosePolicyDialog`, no mesmo padrão do `PublishPolicyDialog`, com
Cancelar e "Encerrar política"; a confirmação chama `closeMutation`, que já
existia e já invalidava a consulta. O teste que exigia esse comportamento
("encerra a política vigente somente após confirmação") estava vermelho antes.

Também corrigido o teste: ele importava o componente **antes** de
`render-helpers`, então o `vi.mock` de `@/contexts/AuthContext` era registrado
depois e o componente resolvia o contexto real ("useAuth must be used within an
AuthProvider"). Reordenado.

## Verificação

- `npx tsc --noEmit` → EXIT=0;
- `npx vitest run tests/components/sicoob tests/pages/SicoobReportsPage.budgetHistory.test.ts tests/hooks/quote/useQuoteAccessLog.test.ts tests/hooks/quote/QuoteAccessLogCard.test.tsx tests/services/sicoob` → **30 arquivos, 201 testes passando**;
- `ApprovalPolicyTab.test.tsx` → 11/11 (era 1/11 antes da correção).

NÃO VERIFICADO: existência de linhas em `quote_audit_logs` e `sicoob_order_items`
em produção (sem credencial nesta sessão).
