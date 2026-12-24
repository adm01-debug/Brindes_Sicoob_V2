# Manutenção de partições

Vale para toda tabela particionada do banco. Hoje e uma so: `public.admin_audit_log`,
particionada por `RANGE (created_at)` em uma tabela por mes.

## Por que isso pode apodrecer em silencio

Particao por mes exige que **algum processo crie a partição do mes seguinte**. Se ele para, o INSERT
nao falha com mensagem clara — ele falha com `no partition of relation "admin_audit_log" found for row`
e a auditoria de administracao para de registrar. Para de registrar **sem** ninguem perceber, porque a
acao do usuario continua funcionando; so o registro fica de fora.

O processo e `public.ensure_admin_audit_log_partitions(months_ahead integer DEFAULT 3)`, agendada em
`pg_cron` como `ensure-admin-audit-log-partitions`, `0 3 1 * *` (todo dia 1, 03:00 UTC), criando
**3 meses a frente**. Ou seja: existe folga de 3 meses antes do problema aparecer, e o cron tem 30
chances por mes de rodar. Quando o alerta de cron do PLC-35 dispara com `cron_job_failing:ensure-admin-audit-log-partitions`,
o relogio esta correndo — ver `CRON_FALHANDO.md`.

## A armadilha que ja aconteceu uma vez

A primeira versao da funcao criava a partição com `CREATE TABLE ... PARTITION OF` e **nada mais**.
Uma partição nova nasce sem herdar RLS nem policies da tabela mae. Resultado: 9 partições ficaram sem
`ENABLE ROW LEVEL SECURITY`, abertas para `anon` e `authenticated`, e a cada mes a funcao criava mais uma
assim, "corrigindo" o problema todos os meses. Corrigido em
`20260916170000_fix_ensure_admin_audit_log_partitions_rls.sql`, que reescreveu a funcao para ligar RLS,
recriar as policies de INSERT e SELECT e revogar `TRUNCATE`, e consertou as 9 partições retroativamente.

**Regra que fica:** ao criar partição, RLS e policies sao parte do DDL, na mesma instrucao. Nunca
so `PARTITION OF`.

## Verificar o estado

```sql
-- partições existentes e o range de cada uma
SELECT child.relname AS particao,
       pg_get_expr(child.relpartbound, child.oid) AS faixa,
       child.relrowsecurity AS rls_ligado,
       (SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND tablename = child.relname) AS policies
FROM pg_inherits
JOIN pg_class child ON child.oid = pg_inherits.inhrelid
JOIN pg_class parent ON parent.oid = pg_inherits.inhparent
WHERE parent.relname = 'admin_audit_log'
ORDER BY child.relname;

-- a partição do mes que vem existe?
SELECT to_regclass('public.admin_audit_log_y' || to_char(now() + interval '1 month', 'YYYY') || '_m' || to_char(now() + interval '1 month', 'MM')) AS proximo_mes;
```

`proximo_mes` nulo = o cron parou. `rls_ligado = false` em qualquer linha = há partição aberta.
`policies < 2` = falta a de SELECT ou a de INSERT.

## Reconhecer problemas

| Sintoma | Causa provavel | Acao |
|---|---|---|
| `no partition of relation "admin_audit_log" found for row` | mes sem partição | rodar `SELECT public.ensure_admin_audit_log_partitions(6);` imediatamente e depois corrigir o cron |
| `rls_ligado = false` em alguma partição | partição criada por DDL incompleto | `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` + recriar as duas policies + conferir `anon` |
| `permission denied for function ensure_admin_audit_log_partitions` | `REVOKE ALL FROM PUBLIC` — esperado; o cron roda como dono da funcao | rodar manualmente como `service_role` ou pela migration, nao como `anon` |
| partição do mes que vem existe mas o mes seguinte nao | `months_ahead` reduzido | conferir o argumento: `SELECT public.ensure_admin_audit_log_partitions(3)` |

## Corrigir

1. **Criar o que falta** — `SELECT public.ensure_admin_audit_log_partitions(6);` e idempotente
   (`CREATE TABLE IF NOT EXISTS` + `DROP POLICY IF EXISTS`), seguro rodar quantas vezes quiser.
2. **Nunca apague partição antiga sem antes exportar.** `DROP TABLE` numa partição e instantaneo e
   nao pede confirmacao; o dado da auditoria de administracao daquele mes vai junto. Retencao de
   auditoria e requisito de compliance — se a politica for apagar, exporte e registre onde.
3. **Se o cron estiver quebrado**, corrija por migration (o `cron.schedule` real esta em
   `20260916120000_admin_audit_log_operations.sql:72`), nunca por `psql` solto em producao — o proximo
   ambiente nao teria a correcao.

## Ensaio

Nunca testar em `admin_audit_log` de producao. Suba um Postgres descartavel, crie a tabela mae
particionada e rode a funcao duas vezes seguidas: a segunda deve passar sem erro (idempotencia) e nao
deve duplicar policies. E o mesmo tipo de prova que `scripts/qa/simular-plc35-alertas-operacionais.py`
faz para os alertas: comportamento provado em banco descartavel, nao em producao.
