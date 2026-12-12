# Encerramento de lacunas P1 — lote 1 (medido em produção, 12/12/2026)

Fecha cinco fichas P1 que estavam `PARCIAL` no `indice-lacunas.csv` **por medição no banco de produção e no código da `main`**, não por leitura de documentação. Cada veredito abaixo cita a prova que o sustenta.

Projeto Supabase medido: `cfmzkthhgliqelozlmwu` (pooler `aws-0-us-east-1`), `main` = `0143fa09c`, ledger com 248 versões aplicadas.

| ID | Antes | Depois | Prova |
|---|---|---|---|
| PLA-T037 | PARCIAL | RESOLVIDO | `save_quote_atomic` deriva `total_cost` e recusa divergência (`20261204143000`, aplicada); alçada por perfil no trigger `trg_validate_quote_real_discount` (`20261207430000`, aplicada), com desconto em reais, padrão de 5% e aprovação amarrada a `approved_quote_row_version`. Conferido em `pg_proc`/`pg_trigger`. |
| SIC-022 | PARCIAL | RESOLVIDO | `pa_budget_entries` com `competencia_ano`/`competencia_mes`; triggers `trg_pa_budget_entries_competencia` e `trg_pa_budget_entries_imutavel`; RPCs `pa_budget_close_competence`, `pa_budget_reconcile`, `pa_budget_move_order`; `20261122120000` no ledger. |
| DOC-05 | PARCIAL | BLOQUEADA_DECISAO | Decisão de IP no servidor (`verificar_acesso_por_ip`, SECURITY DEFINER) e fail-closed no front (`useIPValidation:122`). Mas `ip_access_control` e `ip_whitelist` têm 0 linhas (restrição inativa) e o Auth do Supabase não expõe o IP ao custom access token hook — bloquear a emissão do token exige `db_pre_request` (beta, fora do repo) ou aceitar a UI fail-closed. |
| EDG-12 | PARCIAL | BLOQUEADA_EXTERNA | Cor por vendedor, colunas de retry e cron `sicoob-quote-bitrix-retry` estão na PR #887, que envolve migration e cron (regra 8). Hoje `quotes` tem `bitrix_deal_id`/`bitrix_quote_id`/`synced_to_bitrix`, sem cor e sem retry. |
| PLA-T024 | PARCIAL | BLOQUEADA_DECISAO | Matriz real por papel já existe (`rls-integration-tests/index.ts`: seller×admin × SELECT/UPDATE/DELETE × own/other). O recorte por cooperativa não tem substrato: só 4 tabelas têm `cooperativa_id`; `quotes` tem `organization_id`/`seller_id` e `sicoob_orders` não tem nenhum. Depende de DB-35. |

## Por que só isso mudou

Nenhuma das cinco exigiu código novo: três já estavam implementadas e aplicadas em produção e duas dependem de decisão (modelo multi-tenant e bloqueio de token) ou de liberação da #887. Gravar `RESOLVIDO` sem essa prova seria perder o rastro de quem ainda precisa decidir — que é exatamente o que a fila de lacunas existe para evitar.

## Como reproduzir a medição

```sh
export PGPASSWORD='<senha do cofre>'
psql "host=aws-0-us-east-1.pooler.supabase.com port=5432 dbname=postgres user=postgres.cfmzkthhgliqelozlmwu sslmode=require" -c "
  select tgname from pg_trigger where tgrelid='public.quotes'::regclass and not tgisinternal;
  select proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and proname like 'pa_budget%';
  select count(*) from supabase_migrations.schema_migrations;"
```
