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
