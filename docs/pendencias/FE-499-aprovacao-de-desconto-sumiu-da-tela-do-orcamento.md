# FE-499 — Aprovacao de desconto sumiu da tela do orcamento

- Origem: Auditoria de remocoes da era dos agentes (18/12/2026)
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: P
- Impacto no negocio: gestor e supervisor tinham alcada no banco para liberar desconto acima do limite do
  vendedor e nao tinham onde clicar. O orcamento ficava parado esperando um admin abrir a fila
  `/admin/usuarios?tab=discounts`.

## Estado real conferido (18/12/2026)

Regressao real, aberta em duas etapas por agentes diferentes:

1. `942de1b1b` (14/10/2026, PR #111) trocou a rota `/orcamentos/:id` de `QuoteDetailPage` para
   `QuoteViewPage` (`src/routes/config/quotes.ts`). O `QuoteManagerApprovalBanner`, que tinha os botoes
   Aprovar/Reprovar em contexto, ficou orfao na hora — ninguem notou.
2. `bbef329e3` (28/11/2026, PR #499) apagou o arquivo ja inacessivel. A PR afirmava "nenhum
   comportamento de producao muda" e isso era verdade **daquele commit**: o acesso tinha sumido 45 dias
   antes.

Resultado medido em `origin/main` antes deste fix: `src/pages/QuoteViewPage.tsx:122-127` so mostrava o
banner `DiscountApprovalBanner`, somente leitura ("Aguardando decisao do administrador"), sem botao. Os
unicos botoes vivos estavam em `src/components/admin/DiscountManagementPanel.tsx:129`, montado apenas em
`/admin/usuarios?tab=discounts` atras de `{isAdmin && ...}`
(`src/pages/admin/AdminUsuariosPage.tsx:198`), com guard `AdminRoute role=admin`
(`src/lib/rbac/route-matrix.ts:130`).

**O banco sempre foi mais permissivo que a tela.** `respond_discount_approval_atomic` autoriza quem passa
em `can_manage_quote_scope`: admin, dev, **manager e supervisor dentro do escopo**
(`supabase/migrations/20261013120512_fix_quote_governance_writers_and_freeze_content.sql:767-782`,
cheque em `20260927171216_quote_approval_security_hardening.sql:538-539`).

## O que foi feito

- Novo `src/components/quotes/QuoteDiscountApprovalActions.tsx`: botoes Aprovar/Reprovar e dialogo de
  motivo obrigatorio na reprovacao, chamando `respondToApproval` de `src/hooks/useDiscountApproval.ts:265`
  (a mesma RPC da fila admin — nenhum caminho de escrita novo).
- `src/pages/QuoteViewPage.tsx`: o banner passa a renderizar os botoes para quem tem alcada e mantem o
  selo "Pendente" para quem nao tem. So aparece com `approval.status === "pending"`, porque
  `getApprovalStatus` devolve a ultima solicitacao independente do estado
  (`src/hooks/useDiscountApproval.ts:359-373`).
- Gate de UI pelo helper semantico `useCanRespondDiscountApproval` (`useRBAC().isSupervisorOrAbove`);
  a autoridade final continua sendo a RPC, que valida papel, escopo, estado e concorrencia.
- Teste: `tests/components/quotes/QuoteDiscountApprovalActions.test.tsx` (4 casos — gate, aprovar,
  reprovar com motivo obrigatorio, RPC recusando).

## Criterio de aceite

- [x] Gestor/supervisor com alcada ve Aprovar/Reprovar na propria tela do orcamento.
- [x] Vendedor sem alcada continua vendo so o aviso.
- [x] Reprovar exige motivo e grava `admin_notes`.
- [x] Solicitacao ja respondida nao mostra botao.
- [x] Nenhum caminho de escrita novo: mesma RPC da fila admin.

## Estado final

- RESOLVIDO em 18/12/2026. Acao em contexto restaurada sem recuperar o arquivo antigo e sem alargar o
  perimetro admin (a fila `/admin/usuarios?tab=discounts` segue como esta).
