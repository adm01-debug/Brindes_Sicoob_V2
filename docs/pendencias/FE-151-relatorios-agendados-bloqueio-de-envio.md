# FE-151 — Relatórios agendados: código pronto, envio bloqueado por segredo

- Origem: 15. Notificações e relatórios (Frontend núcleo)
- Status auditoria: EM_REVISAO | Prioridade: P2 | Esforco: P
- Impacto no negocio: o gestor agenda o relatorio e ele nunca chega.

## O que o codigo faz (conferido em 23/12/2026)

O caminho esta **completo e coerente**. Nao faltava cron nem credencial de e-mail
*como codigo* — faltava o segredo no ambiente da Edge.

| Peça | Estado | Evidencia |
|---|---|---|
| Job de cron | **Aplicado** | `public.dispatch_scheduled_reports()` RPC devolveu `request_id` (`359790`) |
| Segredo interno | **Configurado** | POST na edge sem cabecalho -> **401** `credencial_interna_necessaria` (se faltasse o env seria **503** `servico_nao_configurado`) |
| Edge publicada | **Sim** | responde 401/405, nao 404 |
| Schema da tabela | **Coerente** | 2o DDL (`20260402110748`) definiu 13 colunas; a edge le `is_active`, `next_run_at`, `email_to`, `frequency`, `report_name`, `filters`, `last_sent_at` — todas existem; select `*` responde 200 |
| Worker unico | **Sim** | so `send-scheduled-reports` tem cron; `process-scheduled-reports` e executor por id (comentario no topo do arquivo avisa disso) |
| Elegibilidade | **Completa** | `report-eligibility.ts` + revalidacao de `user_roles` e `profiles.is_active/email` |
| Idempotencia | **Completa** | `buildScheduledReportIdempotencyKey(report:next_run_at)` |

## A falha medida

`send-scheduled-reports/index.ts:44`:

```ts
const resendKey = Deno.env.get("RESEND_API_KEY");
```

e em `report-delivery.ts:23`:

```ts
if (!emailProvider) return { status: "blocked", error: "provedor_email_nao_configurado" };
```

Sem `RESEND_API_KEY` no ambiente da Edge, **todo** envio retorna `blocked` e o
agendamento fica vencido em `next_run_at` para sempre. `RESEND_API_KEY` existe como
**GitHub secret** (criado em 11/11/2026), mas GitHub secret nao chega ao runtime da
Edge — sao ambientes distintos e o workflow `deploy-sicoob-functions.yml` nao
injeta nenhum segredo de aplicacao no Supabase.

## Prova de ponta a ponta (executada)

1. Inserida uma linha em `scheduled_reports` com `next_run_at` vencido, usuario real
   com role e perfil ativo, e-mail do proprio usuario. Id
   `61797966-c818-4a08-8aba-25e2b6fe380d`.
2. Chamado `dispatch_scheduled_reports()` — devolveu `request_id` `359790`, ou seja,
   o `pg_net` fez a requisicao.
3. Releitura da linha apos 15 s: `last_sent_at` seguia **null** e `next_run_at`
   seguia no passado — o worker rodou e nao entregou.
4. Linha removida (`204`, tabela de volta a `0` linhas).

Nao foi possivel ler `net._http_response` por REST (sem RPC exposta) nem listar os
secrets de Edge (exige `SUPABASE_ACCESS_TOKEN` de management, que nao esta
disponivel nesta sessao). A conclusao vem do codigo + do 401-vs-503 + do
`last_sent_at` inalterado, e e **suficiente para localizar a causa**; o valor exato
da variavel em producao e **NAO VERIFICADO** diretamente.

## O que falta e de quem e a decisao

Configurar `RESEND_API_KEY` no ambiente das Edge Functions do Supabase. E uma
operacao de **segredo de producao** (regra 8 do fluxo Git): precisa de
`SUPABASE_ACCESS_TOKEN` com permissao de management. Ha script versionado com o
padrao exato para isso — `scripts/provision-webhook-dispatcher-secret.mjs`, que le
do Vault e grava via `POST /v1/projects/{ref}/secrets`. O mesmo padrao fecharia
o FE-151; o valor do Resend teria de sair do GitHub secret para o Vault primeiro,
e isso e decisao do dono.

Depois disso, a verificacao e: inserir um agendamento vencido, chamar
`dispatch_scheduled_reports()`, e ver `last_sent_at` preenchido e `next_run_at`
avancado um ciclo.

## Camadas afetadas

- `supabase/functions/send-scheduled-reports/index.ts:44` (`RESEND_API_KEY`)
- `supabase/functions/send-scheduled-reports/report-delivery.ts:23` (ramo `blocked`)
- `supabase/functions/_shared/scheduled-report-email.ts:62` (`RESEND_API_KEY nao configurada`)
- `supabase/migrations/20261122180000_schedule_scheduled_reports_worker.sql` (cron, aplicado)
- `scripts/provision-webhook-dispatcher-secret.mjs` (padrao existente para gravar secret de Edge)

## Criterio de aceite

- `RESEND_API_KEY` presente no ambiente da Edge `send-scheduled-reports`.
- Um agendamento vencido tem `last_sent_at` preenchido e `next_run_at` avancado apos
  o dispatch.
- O e-mail chega na caixa do destinatario.
