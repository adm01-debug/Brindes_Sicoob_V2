# Anexo E: Logging, Observabilidade, Lógica de Negócio e Validação

> Anexo da [auditoria técnica rumo ao 10/10](../AUDITORIA_10_10_2026-11-28.md). Código lido em `a2432e87e` (25/12/2026); comparação com a edição de 28/11 (`ab8d28aa59`). Gerado só por leitura: nada foi corrigido. **NÃO VERIFICADO** = sem como medir, com o motivo. "Função" ou "edge" é edge function; "RPC" é função do banco chamável pela API; "retrato" é a coleta do banco publicada na branch `contexto` (25/12, 06:49 UTC).
>
> `F/` = corpo da função **como está em produção**, em `docs/contexto/supabase/functions/public/` na branch `contexto`.

---

**Provas executadas.** Dois achados foram reproduzidos em PostgreSQL 16 local e descartável, com o corpo de função de produção ou a migration do repo: a alçada/verba inerte (11-N1) e a aprovação de desconto que trava o cliente (11-N2).

**Padrão que explica vários achados:** o simulador cria um "dublê" que não existe em produção, então o CI fica verde e a função falha no banco real. Três casos confirmados: `cron.job_run_details` com coluna inventada `jobname` (`scripts/qa/simular-plc35-alertas-operacionais.py:140-142`); função `extensions.http_post` criada pelo próprio teste (`scripts/qa/simular-webhook-internal-auth.py:78`); alçada testada com `INSERT` direto como `authenticated`, caminho que o guard de produção proíbe (`scripts/qa/simular-verba-mensal-do-pa-no-orcamento.sql:20-22,115-117`).

---

### 9. Logging / Monitoring: nota 4,5 (28/11: 3)

**Por que essa nota**
- Subiu porque há avanço real: 112 das 113 edges usam o logger estruturado (eram 30 de 107), com gate de CI sem exceções; a CSP libera o Sentry; há sonda de disponibilidade a cada 5 min com histórico de 30 dias; há alertas de webhook, RLS e fila; e verificação diária das edges publicadas.
- Não passa de 4,5 porque o vigia das rotinas agendadas **falha em toda execução** e ninguém foi avisado; os alertas técnicos só chegam ao sino do próprio app (nenhum dispositivo inscrito no push); não há monitor externo; e o Sentry da tela está desligado (não há `VITE_SENTRY_DSN` na Vercel, conferido ao vivo).
- Não é menor porque a base (log JSON com `request_id`, sonda, retenção de webhooks e auditoria) existe e roda em produção.

**Situação dos gaps de 28/11**

| Gap / ação de 28/11 | Situação | Evidência hoje |
|---|---|---|
| Logger estruturado em 30 de 107 edges | **RESOLVIDO** | 112 de 113; falta só `migrate-helper`. Gate `scripts/check-edge-structured-logging.mjs:28-33` com `LEGACY_ALLOWLIST` vazia |
| `console.*` direto (295 linhas em 56 funções) | **ABERTO** | 287 linhas em 53 funções (script próprio): sem JSON, sem `request_id`. Maiores: `external-db-bridge` 57, `crm-db-bridge` 37, `expert-chat` 32. O gate só exige a presença do logger |
| Redação de PII usada por 1 função; erro sem máscara | **ABERTO** | Só `trends-insights/index.ts` importa `_shared/pii-redaction.ts`; `structured-logger.ts:58-68` grava mensagem e stack sem mascarar |
| Sentry desligado no front | **ABERTO, confirmado ao vivo** (sem `VITE_SENTRY_DSN` na Vercel) | A ficha PLC-34 diz "DSN confirmado" porque o chunk `sentry-*.js` carregou. **A prova não serve:** `src/main.tsx:54` importa `@/lib/sentry` sempre, com ou sem DSN |
| CSP sem o ingest do Sentry | **RESOLVIDO no código** | `vercel.json:52,89` e `public/_headers:11` (domínio repetido duas vezes, inofensivo) |
| Sentry nas edges | **ABERTO** | Zero uso de SDK em `supabase/functions` |
| Uptime externo | **ABERTO** | Só a sonda interna (`F/probe_sicoob_portal_health`), que roda dentro do próprio Supabase |
| Alerta fora do app | **ABERTO, na prática** | O gatilho `trg_workspace_notification_push` chama `send-notification`, que no envio imediato só tenta Web Push (`send-notification/index.ts:131-286`), nunca e-mail. `push_subscriptions` tem 0 B de dados (`stats.md`) |
| "succeeded" do `pg_cron` não prova que a edge respondeu | **PARCIAL** | `net._http_response` só é lido pela sonda e pelo worker de aprovação; as demais rotinas descartam a resposta |
| Retenção de `login_attempts` e `telemetry_events` | **ABERTO** | Nenhuma função ou cron apaga essas tabelas (~7,7 mil e ~98,5 mil linhas) |

**Achados novos**

- **9-N1 · ALTA · O alerta de "rotina agendada falhando" está quebrado desde que foi criado.** `check_cron_jobs_failing()` lê `d.jobname` de `cron.job_run_details`, coluna que não existe. As 84 execuções dos últimos 7 dias falharam (conferido ao vivo): `ERROR: column d.jobname does not exist`. Código: `supabase/migrations/20261216230000_plc35_alertas_operacionais.sql:85-89`. *Impacto:* se a rotina de aprovações, e-mails ou limpeza parar, ninguém fica sabendo.
- **9-N2 · BAIXA · Token do link público gravado em claro na telemetria (3.758 linhas ao vivo).** Rotas públicas levam o token no caminho (`/proposta/:token`, `/approve/:token`, `/convite/:token`: `src/routes/config/public.ts:29-50`). `useWebVitals.ts:26` e `error-reporter.ts:179` gravam `location.pathname` em `telemetry_events.url`, legível por supervisor, dev e admin e sem expurgo. O comentário do código supõe token só em query ou fragmento (`error-reporter.ts:178`). *Impacto:* a credencial do link fica copiada numa tabela de log sem prazo e, se o Sentry estiver ligado, num terceiro. *Ressalva:* gestor já lê os tokens de proposta em `quote_approval_tokens` (policy `qatokens_select_scope`); o ganho indevido é maior nos tokens de convite e dossiê.
- **9-N3 · MÉDIA · Alerta crítico pode esperar até o dia seguinte.** `send-notification/index.ts:77-117` aplica Não Perturbe e resumo diário a toda notificação, inclusive "Portal indisponível" e "Rotina falhando"; não há exceção por severidade.
- **9-N4 · MÉDIA · Resumo diário e Não Perturbe regravam as notificações no sino e podem realimentar o resumo.** `queue-runner.ts:72-74` insere cada item de novo e `dispatch-notification-queue/index.ts:108-118` não põe a marca `push_echo`, a trava criada após o laço de 01/12 (`_shared/notification-loop-guard.ts:45`). O gatilho dispara de novo e `addToDigest` pode agendar os mesmos itens para o dia seguinte. *Ressalva:* ainda latente, `notification_digests` e `scheduled_notifications` nunca tiveram dados (0 B).
- **9-N5 · MÉDIA · A sonda mede menos do que o alerta diz.** Consulta só a edge `health-check`, que não toca o banco nem o site (`health-check/index.ts:5-13`), mas avisa "Portal indisponível". `latency_ms` existe na tabela e nunca é preenchida (`F/collect_sicoob_portal_health`). Se o Supabase cair, a sonda cai junto.
- **9-N6 · BAIXA · `error-monitor` só olha metade do tempo e uma fonte.** Roda a cada 10 min (`cron.md`, job 67) e conta os últimos 5 (`error-monitor/index.ts:40`). Lê erros de `query_telemetry`; os erros de tela vão para `telemetry_events` (`error-reporter.ts:115`) e não geram alerta algum.
- **9-N7 · BAIXA · Texto livre digitado pelo usuário vai para o log:** `semantic-search/index.ts:225,236,373`; corpo de erro do fornecedor externo em 11 edges (ex.: `generate-mockup/index.ts:261`, `cnpj-lookup/index.ts:80`).
- **9-N8 · BAIXA · Tabelas de log inchadas:** `workspace_notifications` com ~20 linhas ocupa 46,7 MB; `notification_logs` ~78,5 mil linhas sem expurgo; backup de 33,5 MB em `private` (`stats.md`). Sobra do laço de 01/12.

**Checklist**

| Item | Estado | Evidência |
|---|:-:|---|
| Logs JSON com campos padrão | parcial | Logger em 112/113, mais 287 `console.*` soltos |
| Correlação entre serviços | parcial | `src/lib/request-id-injection.ts:19-50` até a edge; não chega ao banco |
| Níveis | ✔ | `structured-logger.ts:95-105` |
| Retenção | parcial | Webhooks 90 d, auditoria 365 d, cron 7 d; faltam login, telemetria e `notification_logs` |
| Dashboards | ✔ | `/admin/telemetria`, `PortalHealthCard.tsx` |
| `/health` | parcial | Só liveness; `system-healthcheck` mais completo, sem agendamento |
| Uptime externo | ✘ | — |
| Alertas | parcial | Existem, só dentro do app; um deles quebrado |
| Stack e contexto | parcial | Front sim; `withStructuredLogging` descarta a exceção por escolha (`structured-logger.ts:171-173`), então um 500 não tratado não diz a causa |
| Sem PII | ✘ | 9-N2, 9-N7 |

**Gaps para 10/10:** alerta de cron que funcione; canal fora do app sem Não Perturbe; monitor externo do site e da API; Sentry com um erro de teste recebido; máscara de dados no logger; expurgo das 4 tabelas.

**Ações corretivas**
1. **[CRÍTICA] Consertar o vigia das rotinas** · Impacto A · Esforço B · Migration + Teste · `check_cron_jobs_failing`, `scripts/qa/simular-plc35-alertas-operacionais.py`.
   ```sql
   SELECT j.jobname, count(*), max(d.start_time), max(d.return_message)
     FROM cron.job_run_details d JOIN cron.job j USING (jobid)
    WHERE d.start_time > now() - v_janela AND d.status = 'failed'
    GROUP BY j.jobname
   ```
   Baixar para 1 falha quando a rotina roda de hora em hora ou menos: com `HAVING count(*) >= 2` em 60 min, rotina diária ou horária nunca alerta. O simulador deve usar as colunas reais do `pg_cron`. *Aceite:* job 87 "succeeded" e uma falha forçada gera alerta.
2. **[ALTA] Alerta por e-mail ao dono** · A · M · Código + Config · Edge `alert-dispatcher` via Resend para `incident_key`, sem passar por Não Perturbe nem resumo. *Aceite:* falha simulada chega ao e-mail em até 15 min.
3. **[ALTA] Monitor externo gratuito** no site e em `health-check` · A · B · Config (dono). *Aceite:* derrubar o alvo avisa em até 5 min.
4. **[ALTA] Ligar o Sentry** · A · B · Config (dono): criar `VITE_SENTRY_DSN` na Vercel, republicar, provocar um erro, corrigir a ficha PLC-34. *Aceite:* evento visível no Sentry.
5. **[MÉDIA] Tirar token da telemetria** · A · B · Código + Migration · `useWebVitals.ts`, `error-reporter.ts`, `sentry.ts` (`beforeSend` e nome da transação). *Aceite:* `url` grava `/proposta/:token` literal, com teste; linhas antigas limpas.
   ```ts
   const PUBLIC = /^\/(proposta|approve|convite|kit|dossie|colecao-publica|lista-publica|comparar-publica|magic-up-publico|public\/[^/]+)\/[^/]+/;
   export const safePath = (p: string) => p.replace(PUBLIC, "/$1/:token");
   ```
6. **[MÉDIA] `push_echo` e sem reinserção no despacho da fila** · M · B · Código. *Aceite:* um resumo com 3 itens não cria linha nova no sino nem novo resumo.
7. **[MÉDIA] Máscara de PII dentro de `emit()`** e catraca que só deixe `console.*` diminuir · M · M · Código.
8. **[MÉDIA] Expurgo** de `login_attempts` (180 d), `telemetry_events` (90 d), `query_telemetry` (90 d), `notification_logs` (90 d) · M · B · Migration.

---

### 10. Observabilidade: nota 4,0 (28/11: 3)

**Por que essa nota**
- Subiu porque o SLO de tela é medido e exibido (LCP p75 de 5,3 s, acima da meta de 2,5 s: `docs/SLO.md`), a disponibilidade tem série de 30 dias e há flags no banco com efeito real no carrinho e na newsletter.
- Não é maior porque não há taxa, erro e latência por edge: a tabela que alimentaria o painel nunca recebeu linha, e quem a alimentaria está quebrado. O trace é gerado e descartado.
- Não é menor porque há 25 componentes de telemetria no admin, eventos de uso e correlação de ponta a ponta no cabeçalho.

**Situação dos gaps de 28/11**

| Gap | Situação | Evidência |
|---|---|---|
| Traces sem armazenamento | **ABERTO** | `traceparent` só é lido em `admin-audit-hook`; sem OpenTelemetry |
| RED por edge | **ABERTO** | Não existe `edge_request_metrics`. `get_app_health_summary` rotula como "edges" linhas de `webhook_delivery_metrics`, com 0 B em produção |
| Web Vitals coletados duas vezes, 100%, sem limpeza | **ABERTO** | `src/main.tsx:47` e `src/App.tsx:187`; `sampleRate = 1.0` (`useWebVitals.ts:43`) |
| SLO declarado e não medido | **PARCIAL** | `ServiceLevelsCard`, `SecurityLevelsCard`; sem orçamento de erro |
| Métricas de negócio | **RESOLVIDO** | `UsageEventsPanel.tsx`, dashboard executivo |
| Flags sem efeito | **PARCIAL** | `src/lib/system-features.ts` lê `system_settings`: 2 de 3 flags funcionam (10-N1) |

**Achados novos**
- **10-N1 · MÉDIA · A chave "Bloquear envio de orçamento sem verba" não faz nada.** O botão está em `SystemFeatureToggles.tsx:27`; o único outro uso é um comentário que diz que ela funciona (`useQuoteBuilderState.ts:1009-1010`), enquanto `validatePaBudget` (`:260-281`) nunca a consulta. *Impacto:* o administrador acredita ter ligado ou desligado uma trava de dinheiro.
- **10-N2 · MÉDIA · O painel de saúde das edges fica sempre vazio** pela quebra 11-N7. Zero erro ali significa "sem dado", não "saudável".
- **10-N3 · BAIXA · `docs/SLO.md` e `docs/OBSERVABILITY.md` desatualizados.** O SLO diz não haver medição de disponibilidade, e há (`health_probe_runs`). O OBSERVABILITY lista alertas no Slack e no PagerDuty que não existem (QA-61) e cita as edges do Bitrix já removidas.

**Checklist**

| Item | Estado | Evidência |
|---|:-:|---|
| 3 pilares | parcial | Logs sim, métricas parciais, traces não |
| Tracing entre serviços | ✘ | Só cabeçalho |
| RED | ✘ | — |
| USE | ✘ | Sem coleta de recursos do banco |
| Métricas de negócio | ✔ | `UsageEventsPanel.tsx` |
| Consultas lentas | parcial | `pg_stat_statements` e `query_telemetry` |
| Rastreamento central de erros | parcial | Banco sim; Sentry desligado |
| SLI / SLO | parcial | Medido para tela, sem orçamento de erro |
| Runbook ligado ao alerta | ✘ | Alertas levam a `/admin/auditoria` ou `/admin/seguranca`, sem link para `docs/RUNBOOKS` |
| Depurar sem deploy | parcial | 2 flags reais |

**Gaps para 10/10:** RED por edge; SLO de disponibilidade com orçamento; trace consultável; flags que controlem integrações (IA, CRM, e-mail).

**Ações corretivas**
1. **[ALTA] Métrica por edge** · A · M · Migration + Código: `respond()` do logger agrega por hora em `edge_request_metrics` (`fn, hora, total, erros_5xx, p95_ms`), leitura só de admin. *Aceite:* o painel mostra as edges publicadas e usuário comum lê 0 linhas.
2. **[MÉDIA] Consertar ou remover a flag de verba** · M · B · Código. Recomendo remover: trava de dinheiro não deve ser desligável pela tela. *Aceite:* nenhum botão sem efeito.
3. **[MÉDIA] Disponibilidade mensal** a partir de `health_probe_runs`, com `latency_ms` preenchida e sonda também no site · M · B · Migration.
4. **[BAIXA] Uma só coleta de Web Vitals, amostra de 20%** · B · B · Código.
5. **[BAIXA] Link de runbook no `metadata` dos alertas; corrigir SLO.md e OBSERVABILITY.md** · B · B · Código + Documentação.

---

### 11. Lógica de negócio: nota 5,0 (28/11: 5)

**Por que essa nota**
- Os três defeitos de dinheiro de 28/11 foram corrigidos: desconto em R$ conta na alçada, vendedor sem limite herda 5%, e o PDF usa o total do banco. O fuso da verba e a paridade da máquina de estados também.
- Não sobe porque apareceram outros do mesmo porte, dois deles (11-N1 e 11-N2b) criados pelas próprias correções: a alçada e a verba do PA no orçamento **não são aplicadas em nenhum caminho real**, desconto aprovado pelo gestor **impede o cliente de aprovar**, o aval da Singular pode ser contornado pelo link público, e os tributos digitados são descartados.
- Não é menor porque o núcleo do pedido é forte: verba com `FOR UPDATE` e livro imutável, aprovação atômica com valor conferido, autoaprovação proibida por padrão, delegação com prazo máximo de 90 dias e sem ciclo, idempotência em kit, recompra e consolidação. É ele que segura o dano dos furos do orçamento.
- Produção tem quase nenhum orçamento: tudo abaixo é latente e barato de corrigir agora.

**Situação dos gaps de 28/11**

| Gap | Situação | Evidência |
|---|---|---|
| Vendedor sem limite = desconto livre | **RESOLVIDO**, com efeito colateral (11-N2b) | `F/validate_quote_real_discount`: `c_default_limit := 5`, em produção |
| Desconto em R$ fura a alçada | **RESOLVIDO** | Mesma função, `GREATEST(discount_amount, …)`. Reproduzido: 30% em R$ recusado |
| PDF com total diferente do banco | **RESOLVIDO no PDF; o defeito está na tela** (11-N5) | `useQuoteViewData.ts:33-39` |
| Vários cálculos de total no front, sem decimal | **PIOROU** | Seguem `utils/quote-calculations.ts:38` e `hooks/quotes/quoteHelpers.ts`, mais `QuoteTotalsSummary.tsx:75-91`; 329 `.toFixed(`, 71 `parseFloat(` |
| Estados SQL × TS sem teste de paridade | **RESOLVIDO** | `tests/constants/order-status-transitions.test.ts:147-162`. Limite: lê uma migration fixa pelo nome; se outra redefinir a função, o teste não percebe |
| Competência da verba em UTC | **RESOLVIDO** | `AT TIME ZONE 'America/Sao_Paulo'` em 13 funções de produção, incl. `tg_sicoob_order_budget_after_insert`, `validate_sicoob_order_budget`, `pa_budget_apply_state` |
| Validade cortada às 21h | **ABERTO** | `valid_until::date < CURRENT_DATE` (UTC) em `F/apply_local_quote_approval_response_core_20261013` e `F/get_public_quote_approval`. A SIC-056 repete o corte (`20261222203000_*.sql`, `expirar_orcamentos_vencidos`) |
| SLA fixo de 48h corridas, sem escalonamento | **ABERTO** | `F/set_sicoob_order_sla_deadline`; no estouro só o solicitante é avisado, nunca quem deve aprovar (`F/record_sicoob_order_status_event`, bloco final) |
| Preço do kit vem do navegador | **PARCIAL** | O orçamento do kit usa preço de catálogo conferido no servidor (`F/create_sicoob_kit_quote`); `custom_kits.total_price` continua do cliente, só para exibição |
| Cancelar pedido entregue devolve a verba | **ABERTO** | `F/validate_order_status_transition`: `"delivered": ["completed","cancelled"]`; `cancelled` = `liberado` em `F/pa_budget_estado_do_status`. Só admin |
| Pasta `manual/` vazia | **ABERTO** | Só README e TEMPLATE |
| Envio ao cliente dependente do Bitrix | **RESOLVIDO no fluxo**, com 11-N6 | `src/pages/quote-view/QuoteBitrixSync.ts:34-46` |
| n8n: saída sem autenticação ou `event_id`; margem enviada para fora | **PARCIAL** | `quote-sync` saiu; o payload atual não leva margem. Saída assinada quando há segredo, mas sem `event_id` do evento, e a entrada HMAC segue sem proteção contra reenvio (`webhook-inbound/index.ts`). Fluxos do n8n fora do repo: NÃO VERIFICADO |

**Achados novos**

- **11-N1 · ALTA · A alçada e a verba do PA não valem no orçamento (regressão).** O gatilho `zzzz_quote_respects_pa_alcada` começa com `IF current_user IN ('postgres', …) THEN RETURN NEW` (`20261219040000_*.sql:127`). Como `aaa_guard_quote_governance_write` só deixa o status mudar dentro de RPC `SECURITY DEFINER` do dono `postgres`, **toda** mudança real de status cai nesse desvio. *Prova local:* orçamento de R$ 99.000 com alçada de R$ 6.000 é recusado no `UPDATE` direto e **aceito** via RPC. O gatilho anterior, que funcionava, foi apagado em 13/12 (`20261213160000_sic026_unificar_alcada_do_orcamento.sql`). O navegador só confere ao salvar pelo montador; botão "solicitar à Singular", kanban e lista não conferem. *Impacto:* PA envia e o cliente aprova uma compra que não cabe na verba. *Atenuante:* a verba e a alçada são cobradas depois, na aprovação do pedido. `docs/regras-orcamento.md` e as fichas SIC-026 e PLA-T056 afirmam o contrário.
- **11-N2 · ALTA · Desconto aprovado pelo gestor trava a venda.** A aprovação vale só para a versão exata da linha (`dar.approved_quote_row_version = OLD.row_version`). Enviar ao cliente soma 1 à versão; quando o cliente aprova, o gatilho não acha a aprovação e recusa. *Prova local com as funções de produção:* aprovado (v3) → enviado (v4) → aprovação do cliente falha com "Desconto real … não possui aprovação vigente". O mesmo ocorre na aprovação com PDF assinado (`F/approve_quote_with_pdf_atomic_core_20261013`). *Impacto:* o cliente clica em aprovar e recebe erro 503.
  - **11-N2b · ALTA ·** Vendedor sem linha em `seller_discount_limits` nem consegue pedir a aprovação: `F/request_discount_approval_atomic_core_20261013` exige a linha ("Limite de desconto do vendedor não configurado"), enquanto o gatilho aplica 5%. A tabela nunca teve dados em produção (0 B), então hoje **ninguém** passa de 5%, e a tela não avisa (`useSellerDiscountLimits.ts:33`).
- **11-N3 · ALTA · O aval da Singular pode ser contornado pelo link público.** A tela mostra "Gerar Link de Aprovação" em qualquer status (`QuoteViewPage.tsx:173`), a política de inserção só confere o dono (`qatokens_insert_scope`), e a resposta pública aceita orçamento em `draft` e o leva direto a `approved` (`F/apply_local_quote_approval_response_core_20261013`, lista de status). `convert_quote_to_sicoob_order` aceita `approved`. *Impacto:* o PA gera o link, assina ele mesmo e vira pedido sem passar pela Singular, que é o que a SIC-054 quis impedir. *Atenuante:* o pedido ainda exige aprovador diferente do criador, que pode ser o gerente do mesmo PA dentro da alçada.
- **11-N4 · ALTA · Tributos digitados no orçamento são descartados.** `buildInsertPayload` e `buildUpdatePayload` (`src/hooks/quotes/quoteHelpers.ts:119-190`) não incluem `taxes_included` nem `taxes_pending`; o banco está pronto para recebê-los. Perdem-se também `client_cnpj` e `tags`. *Impacto:* a proposta sai sempre com "Não informado nesta proposta", mesmo com ICMS ou IPI pendente informado, e o pedido nasce sem o CNPJ do cliente. Os testes cobrem o formulário e o PDF, não o envio entre eles. Além disso, criar nova versão não copia tributos nem campanha (`F/create_quote_version_atomic_core_20261013`).
- **11-N5 · ALTA · A tela do orçamento mostra um total diferente do gravado.** `QuoteTotalsSummary.tsx:75-91` recalcula e ignora o markup. R$ 1.000 com markup de 20% e desconto de 10%: tela R$ 900; banco, PDF e WhatsApp R$ 1.080. A margem exibida também sai errada. No PDF, os itens aparecem sem o markup e o subtotal com ele, então a soma das linhas não fecha para o cliente.
- **11-N6 · ALTA · "Orçamento enviado ao cliente!" aparece mesmo quando o e-mail falha.** `QuoteBitrixSync.ts:42-44` mostra sucesso, grava histórico e só depois dispara o e-mail com `void`, ignorando o resultado; `useTransactionalEmail.ts` nunca lança erro. A ficha FE-151 registra que a chave do Resend não estava no ambiente das edges (estado de hoje: NÃO VERIFICADO). *Impacto:* o vendedor acredita que enviou e o cliente nunca recebe.
- **11-N7 · MÉDIA · Webhooks de saída nunca são disparados pelo banco.** `F/dispatch_quote_webhook_event:112` e `F/retry_failed_webhook_deliveries:152` chamam `extensions.http_post`. O `pg_net` instala suas funções no esquema `net`, e as outras 18 funções do sistema usam `net.http_post`. O erro é engolido por `EXCEPTION WHEN OTHERS`. *Impacto:* qualquer integração n8n cadastrada em `/admin/conexoes` passa no teste manual e nunca recebe evento real. Hoje não há webhook cadastrado. Confirmado ao vivo: só existe `net.http_post`.
- **11-N8 · MÉDIA · Validade impressa um dia antes.** `valid_until` é gravado como 00:00 UTC e exibido no fuso local: 30/12 vira 29/12 no PDF (`useQuoteViewData.ts:75,97`), nos dois textos de WhatsApp (`:133`, `QuoteWhatsAppShare.tsx:47`), na página do cliente (`QuoteApprovalCard.tsx:138`) e na lista (`QuotesListPage.tsx:161`). Reproduzido em Node com `TZ=America/Sao_Paulo`.
- **11-N9 · MÉDIA · Expiração automática mesclada e fora da lista de aplicação.** `20261222203000` (SIC-056), `20261222210000` (SIC-002) e `20261223235500` (SIC-080) não estão na allowlist de `scripts/db/apply-sicoob-migrations.mjs` nem no ledger de produção.
- **11-N10 · ALTA · "Forçar logout" não derruba ninguém** (detalhe na dimensão 2)**.** `force-global-logout/index.ts:64,158` passa o **id do usuário** a `auth.admin.signOut`, que espera o token de acesso; a chamada falha para todos e a edge responde `success: true` com 0 sessões.
- **11-N11 · BAIXA · "Cancelar Envio" sempre dá erro.** A tela pede `sent → pending` (`QuoteViewPage.tsx:70-76`), transição que `F/assert_quote_transition` não permite; o link do cliente também não seria revogado.
- **11-N12 · BAIXA ·** Custo ausente vira 70% do preço (`quoteHelpers.ts:16-17`, `quote-calculations.ts:24`): a margem mostrada é inventada. A correção (#1240) foi revertida em 24/12 (#1248) à espera da edge.
- **11-N13 · BAIXA ·** Mensagem de alçada sai truncada ("10.00.2f%"): `RAISE` não aceita `%.2f` (`F/validate_quote_real_discount`). Reproduzido.

**Checklist**

| Item | Estado | Evidência |
|---|:-:|---|
| Camada própria | parcial | Regras no banco; duplicadas em 3 pontos do front |
| Testes de regras críticas | parcial | 56 simuladores, 3 deles com dublê que esconde a falha |
| Edge cases | parcial | Bons no pedido; fluxo orçamento → desconto → envio → cliente sem teste de ponta a ponta |
| Regras configuráveis | parcial | Alçadas e políticas no banco; SLA, 5% e 48h no código |
| Linguagem ubíqua | parcial | `quotes.singular_id` e `profiles.cooperativa_id` para o mesmo conceito; `QuoteBitrixSync.ts` sem Bitrix |
| Máquina de estados | ✔ | Pedido e orçamento no servidor |
| Datas e fuso | parcial | Verba certa; validade errada em dois sentidos |
| Dinheiro decimal | parcial | `numeric` no banco, `float` no front |
| Front × back | ✘ | 11-N1, N4, N5 |
| Aprovação e escalonamento | parcial | Delegação boa; sem escalonamento automático; N2 e N3 |

**Gaps para 10/10:** gate que valha no caminho real; um teste que percorra orçamento, desconto, envio, aprovação e pedido com as funções de produção; um só cálculo de total; recibo de entrega; SLA em horas úteis; regras do dono escritas em `manual/`.

**Ações corretivas**
1. **[CRÍTICA] Alçada e verba valendo dentro da RPC** · A · B · Migration + Teste · nova migration de `quote_respects_pa_alcada`. Trocar o desvio por papel pelo usuário real:
   ```sql
   IF (SELECT auth.uid()) IS NULL THEN RETURN NEW; END IF;  -- cron, seed e migration
   ```
   A aprovação pública também não tem `auth.uid()`; como `approved` não está entre os status conferidos, nada muda ali. *Aceite:* simulador que chame `bulk_update_quote_status_atomic` como `authenticated` recusa valor acima da alçada e acima da verba.
2. **[CRÍTICA] Aprovação de desconto que sobreviva ao envio** · A · B · Migration. Amarrar a aprovação ao conteúdo, não à versão (o conteúdo de orçamento enviado já é imutável):
   ```sql
   AND dar.status = 'approved'
   AND dar.requested_real_discount_percent = v_real_pct
   AND dar.approved_quote_row_version <= OLD.row_version
   AND NEW.total IS NOT DISTINCT FROM OLD.total
   ```
   Invalidar as aprovações quando o orçamento voltar a rascunho. Em `request_discount_approval_atomic_core`, usar `COALESCE(limite, 5)`; no front, o mesmo padrão. *Aceite:* pedido → aprovado → enviado → aprovado pelo cliente funciona, inclusive para vendedor sem linha; mudar o desconto exige nova aprovação.
3. **[ALTA] Link público respeita a Singular** · A · B · Migration + Código. Responder só a `sent` ou `viewed` (ou `pending` quando não for de PA); recusar token para PA sem `approved_singular`; esconder o cartão nesses casos. *Aceite:* PA em rascunho recebe recusa no banco e não vê o botão.
4. **[ALTA] Enviar `taxes_included`, `taxes_pending`, `client_cnpj` e `tags`** · A · B · Código + Migration (os dois últimos também faltam em `save_quote_atomic`; tributos e campanha, na nova versão). *Aceite:* teste que salva e relê os quatro campos.
5. **[ALTA] Tela do orçamento usa os totais gravados** · A · B · Código · `QuoteTotalsSummary` recebe `subtotal`, `discount_amount` e `total`; itens do PDF com o preço já marcado. *Aceite:* markup de 20% mostra o mesmo total em tela, PDF, WhatsApp e link.
6. **[ALTA] Só dizer "enviado" com recibo** · A · B · Código. *Aceite:* e-mail recusado mostra "Marcado como enviado, mas o e-mail não saiu. Copie o link." e oferece reenviar.
7. **[ALTA] Trocar `extensions.http_post` por `net.http_post`** · M · B · Migration + Teste; retirar o dublê do simulador e incluir `event_id`. *Aceite:* mudança de status grava linha em `webhook_deliveries`.
8. **[ALTA] Decidir as 3 migrations paradas** e barrar no CI migration nova fora da allowlist · M · B · Processo (dono).
9. **[MÉDIA] Validade como data** · M · B · Código + Migration: gravar 23:59:59 de Brasília e exibir com fuso fixo; comparar com `(now() AT TIME ZONE 'America/Sao_Paulo')::date`. *Aceite:* validade 30/12 aparece como 30/12 e aceita resposta às 23h.
10. **[MÉDIA] SLA em horas úteis, com aviso ao aprovador e escalonamento** · M · M · Decisão do dono + Migration.
11. **[MÉDIA] `src/lib/quotes/totals.ts` em centavos** como única conta do front · M · M · Código.

---

### 19. Validação: nota 5,0 (28/11: 5)

**Por que essa nota**
- Houve pouco movimento: limite de requisições nas rotas públicas e o bucket secundário de personalização deixou de ser público. As lacunas de 28/11 seguem quase todas.
- Não é maior porque 30 edges leem corpo sem schema e sem gate, `secure-upload` não mudou, nenhum schema é compartilhado e o CNPJ alfanumérico, em vigor desde julho de 2026, ainda é recusado.
- Não é menor porque a escrita de dinheiro é validada no banco, a proposta pública valida entrada na edge e na RPC, e o upload de documento de pedido confere magic bytes e falha fechado.

**Situação dos gaps de 28/11**

| Gap | Situação | Evidência |
|---|---|---|
| Edges que leem corpo sem zod | **ABERTO** | 30 de 75 (45 com zod; outras 38 não leem corpo). O critério difere do de 28/11 (23 de 64); não comparar como piora. Parte valida à mão com cuidado (`quote-approval`, `quote-price-attestation`, `send-newsletter`, `webhook-inbound`). Sem tipo conferido: `force-global-logout:121`, `block-ip-temporarily:81`, `step-up-verify:142`, `sicoob-reorder:396`, `secure-upload` |
| Gate de CI para zod | **ABERTO** | A própria ADR 0003 admite que não existe |
| Schema compartilhado | **ABERTO** | Front zod 4.6; edges zod 3.22 e 3.23 por três origens |
| Formulários com schema | **ABERTO** | 27 com `<form>`; 4 com react-hook-form + zod |
| `maxLength` | **ABERTO** | 58 de 777 campos `Input`/`Textarea` (eram 44 de 773) |
| Upload fraco em `secure-upload` | **ABERTO** | 19-N1 |
| MIME nos buckets | **PARCIAL** | Só `avatars` tem lista de MIME; `exports`, `order-documents`, `proposals` e `sicoob-order-documents` sem limite de tamanho nem MIME (`storage.md`) |
| CNPJ alfanumérico | **ABERTO** | `masks.ts:2,22-44`, `format.ts:31-34`, `pixMask.ts:80`, `cnpj-lookup/index.ts:10` |
| Validador de CPF | **PARCIAL** | Existe só para chave Pix (`pixMask.ts:67`) |

**Achados novos**
- **19-N1 · MÉDIA · `secure-upload` confia no navegador para tudo** (sem mudança desde 28/11): `folder`, extensão e `contentType` vêm do cliente (`:55,148,151`); o arquivo inteiro vai para a memória antes de qualquer limite (`:65`); sem magic bytes; e sem a chave do VirusTotal o arquivo entra como "verified" (`:89`). *Atenuante:* login exigido, buckets privados e teto de 5 MB.
- **19-N2 · MÉDIA · Cliente com CNPJ novo não consegue assinar a proposta.** O campo apaga letras (`QuoteSignaturePad.tsx:28-31`) e a RPC exige só dígitos (`_signer_document !~ '^([0-9]{11}|[0-9]{14})$'`). Isso amplia o impacto dado como baixo em 28/11.
- **19-N3 · MÉDIA · A assinatura aceita CPF ou CNPJ inexistente.** Só o comprimento é conferido, na tela e no banco; "11111111111" passa. *Impacto:* enfraquece a prova de quem aprovou.
- **19-N4 · BAIXA ·** 26 edges devolvem a mensagem interna de erro ao cliente em falha inesperada (ex.: `secure-upload/index.ts`, bloco `catch`; `webhook-inbound`).
- **19-N5 · BAIXA ·** Só 6 edges limitam o tamanho do corpo antes de ler. 64 de 148 campos numéricos não têm `min`.

**Checklist**

| Item | Estado | Evidência |
|---|:-:|---|
| Front | parcial | 4 formulários com schema |
| Back | parcial | Banco forte; 30 edges sem schema |
| Schema compartilhado | ✘ | — |
| Mensagens claras | parcial | Boas em orçamento e pedido; ver 11-N13 |
| Upload MIME + magic bytes | parcial | `sicoob-document-ingest` sim; `secure-upload` não |
| Formatos BR | parcial | CNPJ numérico, CPF só no Pix, telefone e CEP só máscara |
| Limites de tamanho | parcial | 58 de 777 campos; 4 buckets sem teto |
| Rich text | parcial | HTML do CMS em `CmsSections.tsx:14`; sem sanitização (dimensão 16) |
| Ranges numéricos | parcial | Banco sim; front parcial |
| Relações e transições | ✔ | Servidor |
| Regra de negócio | parcial | Ver 11-N1 a N4 |

**Gaps para 10/10:** zod em toda edge que lê corpo, com gate; pacote de schemas único; CNPJ alfanumérico; upload com lista de tipos e conteúdo conferido; limites vindos do schema.

**Ações corretivas**
1. **[ALTA] Endurecer `secure-upload`** · A · B · Código: tamanho antes de ler, lista de tipos por magic bytes (reusar `sicoob-document-ingest/inspection.ts`), extensão derivada do tipo real, `folder` por lista, falha fechada sem antivírus. *Aceite:* HTML renomeado para `.png` recebe 415.
2. **[ALTA] CNPJ alfanumérico e dígito verificador num módulo só** · A · M · Código + Migration · `masks.ts`, `format.ts`, `pixMask.ts`, `cnpj-lookup`, `QuoteSignaturePad.tsx`, `submit_signed_quote_response`.
   ```ts
   const val = (c: string) => c.charCodeAt(0) - 48;          // 0-9 → 0..9, A-Z → 17..42
   export const CNPJ_RE = /^[0-9A-Z]{12}\d{2}$/;
   ```
   *Aceite:* alfanumérico válido é aceito na consulta e na assinatura; CPF e CNPJ com dígito errado são recusados na tela e no banco.
3. **[ALTA] Zod nas edges sem schema + gate** · M · M · Código + CI. Começar por `force-global-logout`, `block-ip-temporarily`, `step-up-verify` e `sicoob-reorder`; o gate falha quando há leitura de corpo sem schema, com lista de exceções que só diminui. *Aceite:* gate verde com lista zerada.
4. **[MÉDIA] Limite e MIME nos buckets** · M · B · Migration (dono).
5. **[MÉDIA] `maxLength` e `min` a partir do schema**, começando por cliente, verba e pedido · M · M · Código.
6. **[BAIXA] Resposta 500 genérica com `request_id`** nas 26 edges · B · B · Código.

---

## Conferências ao vivo (25/12/2026, só leitura)

| Pergunta | Resposta |
|---|---|
| Vigia de cron | 84 falhas em 84 execuções |
| `quote_respects_pa_alcada` em produção | começa com o desvio por `current_user`, como no repositório |
| `http_post` | só em `net`; não existe em `extensions` |
| Respostas HTTP recentes do banco | 1.040 com 200, 216 com 404, 4 sem resposta |
| Sonda de disponibilidade | 4.635 de 4.639 medições ok |
| Chave de evidência da assinatura pública | 1 ativa |
| `local_products` | não existe |

**NÃO VERIFICADO:** `RESEND_API_KEY` e `NOTIFICATION_FROM_EMAIL` no ambiente das edges (existir no GitHub não prova); fluxos do n8n, que ficam fora do repositório.
