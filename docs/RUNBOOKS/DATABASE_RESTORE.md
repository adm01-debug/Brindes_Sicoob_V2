# Runbook — Restauração do banco canônico

Executado e medido em 2026-12-13 contra o projeto `cfmzkthhgliqelozlmwu` (produção).
Este runbook é a prova documentada do item PLC-27/QA-65: o backup lógico foi feito, restaurado
num Postgres descartável e as contagens conferidas.

## Como disparar

Automacao: workflow `Prova de restauração (PLC-27)` em Actions > Run workflow.

**Calendario:** roda sozinho no dia 1o de janeiro e 1o de julho, 04:00 UTC (`cron: '0 4 1 1,7 *'`).
Ensaio que so acontece quando alguem lembra nao e plano de recuperacao. Falha no ensaio agendado
abre issue automatica pelo `notificar-falha` (QA-43), entao restore quebrado vira notificacao e nao
silencio.
O job roda `scripts/db/test-restore.mjs` no environment `construction`, que e o unico dono do
secret `SUPABASE_DB_URL`, e usa o Docker do proprio runner. Nada e escrito na origem.

Localmente, com uma string de conexao em maos:

```sh
SUPABASE_DB_URL='postgresql://postgres.<ref>:<senha>@aws-0-us-east-1.pooler.supabase.com:5432/postgres' \
  node scripts/db/test-restore.mjs
```

Saída esperada (medida em produção):

```
[restore] servidor 17; imagem postgres:17-alpine
[restore] dump 23.1 MB sha256=c9720dd379713b3817f931b5287cad9afb29f4607c837b1a7a6e7d89e02b594b
[restore] 8 erro(s) de restore ignorado(s) (schemas de extensão)
[restore] tabelas: origem 305 | restaurada 305
[restore] linhas:  origem 371501 | restaurada 371501
[restore] OK: contagens idênticas (tabelas voláteis divergentes: 2)
```

`exit 0` = restore aprovado. `exit 1` = divergência em tabela não volátil. `exit 2` = não foi
possível medir.

## O que o script faz

1. Lê a major do servidor de origem e usa a **mesma** imagem (`postgres:<major>-alpine`). Divergência
   de major aborta o `pg_dump`.
2. `pg_dump -Fc` para um diretório temporário, com `sha256` publicado.
3. Sobe um Postgres descartável, cria as roles do Supabase (`anon`, `authenticated`, `service_role`
   com `BYPASSRLS`, `supabase_*_admin`, `authenticator`, `dashboard_user`, `pgsodium_*`).
   Só considera o banco pronto quando uma consulta real passa **três vezes seguidas**: o entrypoint
   do Postgres sobe um servidor temporário que desliga em seguida, e `pg_isready` acerta esse servidor
   — o restore morre com `the database system is shutting down`.
4. `pg_restore --no-owner --no-privileges --no-comments` lendo o dump **de dentro do container**
   (canalizar 24 MB por stdin não é confiável: o pipe quebra e o restore fica parcial). Se o restore
   não criar nenhuma tabela em `public`, o script aborta em vez de declarar sucesso.
5. Compara a contagem de linhas de todas as tabelas de `public`, `auth` e `storage` entre origem e
   restaurado.
6. Remove container e dump. O dump **não é versionado**: tem dado de produção e PII.
   Para preservar: `--keep-dump` (o caminho é impresso no fim — apague depois de usar).

## Fatos medidos (2026-12-13)

| Medida | Valor |
|---|---|
| Versão do servidor | PostgreSQL 17.6 |
| Tamanho do dump | 23,1 MB |
| Tempo de dump | ~3m20s |
| Tempo de restore | 24s |
| Tabelas (`public`) | 268 |
| Tabelas (`public` + `auth` + `storage`) | 305 origem × 305 restaurada |
| Linhas | 371.501 origem × 371.501 restaurada |
| Funções em `public` | 467 |
| Erros de restore ignorados | 8, todos `setval` de sequências do schema `cron` |
| Divergências | 2 tabelas voláteis com cron ativo |

Tabelas voláteis conhecidas (mudam durante o teste por cron/worker ou telemetria; divergência não é
perda): `health_probe_runs`, `sicoob_approval_worker_dispatches`, `telemetry_events`.

Anexos: produção tem **14 buckets e 0 objetos** em `storage.objects`, e nenhuma linha de
`art_file_attachments`, `generated_mockups` ou `order_invoices` aponta para o Storage. Ou seja, o
vínculo banco × anexos é vazio hoje — a restauração de metadata de arquivos não perde nada.

## Recuperação real (incidente)

1. Identificar o instante do erro em `admin_audit_log`.
2. Restaurar pelo painel do Supabase (PITR ou backup diário) **num projeto novo**, nunca sobre o
   projeto em uso.
3. Rodar este script apontando `SUPABASE_DB_URL` para a instância restaurada: contagens iguais às
   da tabela acima = banco íntegro.
4. Republicar as edge functions e conferir os secrets antes de trocar o tráfego.
5. Reexecutar webhooks pendentes para cobrir o intervalo entre o restore e o presente.

## Limite conhecido — PITR não verificado

O PITR **não** foi confirmado. A Management API respondeu 403
(`account does not have the necessary privileges`) para o token disponível, e o endpoint de backups
retorna 404. Não há evidência de que o plano contratado inclua PITR nem de que os snapshots existam.
Enquanto isso não for confirmado no painel, a recuperação comprovada é **dump lógico + restore**,
com RPO igual ao intervalo entre dumps (não 24 h garantidas).

> Runbook relacionado: `RESTORE_PITR.md`.
