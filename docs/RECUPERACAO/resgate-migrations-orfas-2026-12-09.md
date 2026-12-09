# Resgate das migrations orfas (auditoria de descartes, 08-09/12/2026)

Projeto: `cfmzkthhgliqelozlmwu` (Brindes_Sicoob_V2). Medido em 08/12/2026.

## Achado

Das 697 migrations `.sql` ativas, 500 nao tem linha no ledger remoto
(`supabase_migrations.schema_migrations`, 195 versoes). A maioria e passivo legado
(2024-2025) que usa nomes de tabela que o sistema abandonou. O filtro decisivo foi
**existe o objeto declarado no banco?**: 23 migrations recentes (>= 20261101)
declaram tabela ou funcao que **nao existe** em producao, e 10 delas sao consumidas
por telas integradas na `main`:

| migration | objeto | consumidor na main |
|---|---|---|
| `20261207120000_cupom_resgate_atomico` | `coupon_redemptions`, `redeem_coupon` | `src/components/cart/CouponInput.tsx:34`, `src/components/admin/CouponRedemptionsPanel.tsx` |
| `20261207160000_passkeys_webauthn` | `user_passkeys`, `webauthn_challenges` | `src/hooks/useWebAuthn.ts` <- `PasskeyManager.tsx` |
| `20261207010000_workflows_ia_persistidos` | `ai_workflows` | `src/hooks/useWorkflowPersistence.ts` <- `WorkflowCanvas.tsx` |
| `20261207250000_plax02_evidencias_de_auditoria` | `audit_evidence` | `src/pages/admin/AuditEvidenceDashboard.tsx` |
| `20261207260000_edg45_monitor_de_disponibilidade` | `health_probe_runs` | `src/components/admin/PortalHealthCard.tsx` |
| `20261130130000_adm39_industry_recommendations` | `industry_recommendations*` | `AdminRecomendacoesRamoPage.tsx`, `EmpiricalRecommendations.tsx` |
| `20261203020000_doc34_relatorio_mensal` | `monthly_health_reports` | `MonthlyHealthReportHistory.tsx` |
| `20261202160000_verba_pa...` | `pa_budget_adjustments` | nenhum arquivo (banco apenas) |
| `20261207230000_fe092_teto_alcada_superior` | `escalate_sicoob_order_above_board_ceiling` | `src/services/orderService.ts` |
| `20261207270000_sic046_desdobrar_consolidacao` | `dispatch_sicoob_quote_consolidation` | `src/services/quoteConsolidationService.ts` |

Comprovacao direta por REST em 08/12/2026: `coupon_redemptions` responde
`PGRST205` e `redeem_coupon` responde `PGRST202` — a tela de cupom da `main` chama
uma RPC inexistente.

## O que este PR faz

1. Registra no `TARGETS` de `scripts/db/apply-sicoob-migrations.mjs` 17 migrations
   das 23 que ainda nao estavam autorizadas (6 ja estavam, vindas da #782).
2. Inclui a migration `20261207340000_db35_revoga_anon_check_webhook_delivery_health.sql`
   (mesmo sha256 dos PRs #776/#784), que fecha a unica violacao do gate
   `compliance-audit` na `main`: `anon` podia executar `check_webhook_delivery_health()`.
3. Republica o ADM-29 como `20261207350000_adm29_executor_da_fila_sem_wrapper_transacional.sql`:
   a `20261207000000_executor_fila_otimizacoes.sql` abre e fecha transacao propria
   (`BEGIN;` linha 6, `COMMIT;` linha 139), o que `parseTarget` recusa por definicao
   (`apply-sicoob-migrations.mjs:595`). Migration mesclada e imutavel, entao o
   conteudo foi republicado sem o wrapper. Consumidor: `useOptimizationQueue.ts:73`.

Validacao sem escrever no banco: `node scripts/db/apply-sicoob-migrations.mjs --verify-files`
ok (nenhum alvo com controle transacional ou `CONCURRENTLY`) e `--check` em modo
somente leitura devolve `mutation:false` com 30 alvos pendentes autorizados.

## O que fica aberto (decisao do dono)

- **11 versoes** nao criam objeto ausente (tabela/funcao declarada ja existe, ou a
  migration so ajusta grants/politicas) mas tambem nao tem linha no ledger:
  `20261203030000`, `20261203040000`, `20261204143000`, `20261205110000`,
  `20261206050000`, `20261207180000`, `20261207190000`, `20261207200000`,
  `20261207220000`, `20261207280000`, `20261207290000`. Nao foram incluidas no
  `TARGETS` porque varias fazem `ALTER TABLE ... ADD COLUMN` sem `IF NOT EXISTS` e
  falhariam na reaplicacao. Regularizar o ledger delas e assunto de reconciliacao
  (baseline), nao de replay.
- **`20261207000000`** continua fora do runner (wrapper transacional). A versao
  efetiva passa a ser a `20261207350000`.

## Proximo passo operacional

Dispatch de `.github/workflows/apply-sicoob-migrations.yml` na `main` com
`confirmar=APLICAR`. A aplicacao e atomica: se qualquer um dos 30 alvos falhar,
nada e gravado.

## Falha do primeiro `APLICAR` (run 48198530459, 09/12/2026) e correção

O runner é atômico: o run falhou em `Aplicar allowlist com ledger atômico` com
`42601: syntax error at or near "ROWLEVEL"` e **nada foi gravado** (ledger segue em 195
versões, máx. `20261202013000`, conferido por consulta depois do run).
Causa: `20261203020000_doc34_relatorio_mensal_persistencia_e_cron.sql:41` escreve
`ENABLE ROWLEVEL SECURITY`. Medido com `pglast.parse_sql` nos 113 alvos da allowlist: é o
único erro de sintaxe real (o outro é BOM em `20261117092000`, já aplicada).
Migration mesclada é imutável, então o conteúdo foi republicado como
`20261207360000_doc34_relatorio_mensal_republicado_sem_typo.sql` (corpo idêntico, só o typo
corrigido) e a entrada da allowlist foi trocada no mesmo lugar.

## Lote 2 — migrations repetíveis registradas no runner (09/12/2026)

Medição read-only em produção (ledger parou em `20261202013000`) mostrou que as 9 migrations abaixo
são idempotentes/repetíveis e ainda não estavam no runner; entram agora, em ordem de versão, no
mesmo apply atômico:

| Versão | Tema |
|---|---|
| `20261203030000` | DB-20 relatório de performance com EXPLAIN real |
| `20261203040000` | PLB-10 tributos declarados na proposta |
| `20261204143000` | coerência de custos da personalização |
| `20261205110000` | artwork Sicoob via quarentena |
| `20261207180000` | desativa export queue v3 (substitui a `20261206050000`) |
| `20261207200000` | desativa seed QA fictício (DB-33) |
| `20261207220000` | cálculo de status de saúde de segurança (DB-28) |
| `20261207280000` | QA-63 alerta de webhooks |
| `20261207290000` | EXTAUD-1001 alçada de desconto com reais e padrão |

**Decisões:**

- `20261206050000_revoga_process_export_queue_v3` **não** é registrada: conflita com a
  `20261207180000` (que troca o corpo por `RAISE EXCEPTION`, revoga PUBLIC/anon/authenticated e
  comenta a função). A `20261207180000` é a versão final; a antiga fica como histórico.
- `20261207190000_corrigir_checks_hardening_db32` **não** é registrada: o `check_hardening_status` e o
  `snapshot_hardening_status` dela estão corretos (job real `cleanup-security-logs`, MFA medido em
  `auth.mfa_factors`), mas o `notify_hardening_regression` regride o corpo vivo
  (`20261201125000`): perde `category='security'`, `action_url`, título/tipo do alerta, o campo
  `failures` do retorno e a chave de dedupe. Como migration mesclada é imutável, foi republicada
  como `20261207370000_db32_hardening_sem_regredir_notificacao.sql` — mesmos dois checks corrigidos,
  mas com `notify_hardening_regression` derivado do corpo vivo, trocando só o nome do job e a medição de MFA.

## Preflight contra produção e republicações (09/12/2026)

O primeiro `APLICAR` (run `48217938146`) falhou na `20261204231000` (`text = uuid`; republicada como
`20261207380000`). Antes de re-despachar, um preflight somente-leitura conferiu as 40 migrations pendentes
contra o schema real de produção e achou mais 7 problemas. Migration mesclada é imutável, então cada uma
foi republicada com versão nova, **no mesmo lugar** da allowlist:

| Original (sai da allowlist) | Nova | Problema medido |
|---|---|---|
| `20261202160000_verba_pa_…` | `20261207390000_sic021_verba_pa_trilha_por_trigger` | `salvar_verba_pa` é `SECURITY INVOKER` e `authenticated` não tem INSERT em `pa_budget_adjustments`: 42501 em toda criação/edição de verba. A trilha passa para trigger `SECURITY DEFINER`. |
| `20261202170000_sicoob_alcada_superior_…` | `20261207400000_alcada_superior_sem_ramo_aberto_a_todos` | ramo `p_board_only` sem checar papel nem cooperativa: qualquer usuário ativo aprovava pedido escalado. Passa a exigir `gestor_compras`/`comprador_singular` da mesma cooperativa; simulador `simular-alcada-superior-sicoob.py` ganhou 2 casos negativos. |
| `20261207140000_fila_notificacoes_agendadas` | `20261207410000_fila_notificacoes_retry_vira_failed` | `status='retry'` viola o CHECK novo (23514): retries nunca funcionavam. |
| `20261207230000_fe092_…` | `20261207420000_fe092_teto_alcada_superior_com_virgula` | faltava vírgula entre `MESSAGE` e `HINT` (42601): abortaria o apply inteiro. |
| `20261207290000_extaud1001_…` | `20261207430000_extaud1001_trigger_cobre_discount_amount` | o trigger vivo não observa `UPDATE OF discount_amount`: desconto em reais seguia sem alçada. |
| `20261207350000_adm29_…` | `20261207440000_adm29_executor_da_fila_acl_do_enqueue` | `DROP` descarta a ACL e o default de `public` dá EXECUTE a `anon`. |

**Fora do runner por ora:** `20261207270000_sic046_desdobrar_consolidacao_em_pedidos` — a FK viva de
`sicoob_orders.consolidation_id` aponta para `order_consolidations`, não `quote_consolidations`; a função
falharia com 23503 no primeiro pedido. Precisa de redesenho (coluna própria `quote_consolidation_id`), não de
correção de uma linha. A RPC continua listada em `scripts/db/.check-runtime-refs-allowlist.json`.

**Pendente de decisão do dono:** `apply_optimization_action` é chamada pelo navegador (`authenticated`)
mas só `service_role` executa; e a policy de `audit_evidence` usa `has_role(…,'admin')`.

## Segundo preflight e execução local (09/12/2026)

Um segundo preflight read-only contra produção achou defeitos de lógica nas republicações; todos
corrigidos **no mesmo arquivo** (as migrations ainda não estavam na `main`) e com sha256 atualizado no runner:

| Migration | Defeito | Correção |
|---|---|---|
| `20261207410000` fila de notificações | `finish_scheduled_notification('failed')` deixava o claim reenviar a falha definitiva até 5 vezes | `failed` grava `retry_count >= 5` (terminal); só `retry` volta à fila |
| `20261207420000` FE-092 | `escalate_…` fazia `UPDATE` direto `pending→waiting_approval` (o guard de transição exige a operação `request`) e chamava `request_sicoob_order_approval` com status errado | usa `request_sicoob_order_approval(…,'pending',…,false)` e depois a escalação; `sicoob_order_exceeds_board_ceiling` fechada ao navegador (vazava o teto de outra cooperativa) |
| `20261207440000` ADM-29 | `apply_optimization_action` só `service_role`, mas o painel a chama como `authenticated` (todo item falhava com 42501) | `authenticated` + `service_role`, guarda interna admin/service_role e `where` do índice restrito a comparação simples |
| `20261207450000` SIC-046 (nova, substitui a `20261207270000`) | ver cabeçalho do arquivo | converte com a identidade do vendedor do orçamento, sem coluna nova, sem despachar lote inexistente |

Postgres 16 existe na máquina (`/usr/lib/postgresql/16/bin`), então os simuladores `scripts/qa/simular-*.py`
rodam com um shim de `docker` apontando para um cluster descartável. `simular-alcada-superior-sicoob.py`:
**11/11** (o caso positivo falhava porque a fixture criava o gestor sem cooperativa; ajustada).
SIC-046 e `apply_optimization_action` foram exercitados em banco local com stubs (impersonação e restauração da
identidade, falha parcial, reexecução, bloqueio de reexecução pós-fechamento, guarda admin, predicado malicioso barrado).
