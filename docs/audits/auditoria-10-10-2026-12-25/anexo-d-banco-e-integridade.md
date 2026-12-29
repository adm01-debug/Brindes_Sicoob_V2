# Anexo D: Banco de Dados e Integridade

> Anexo da [auditoria técnica rumo ao 10/10](../AUDITORIA_10_10_2026-11-28.md). Código lido em `a2432e87e` (25/12/2026); comparação com a edição de 28/11 (`ab8d28aa59`). Gerado só por leitura: nada foi corrigido. **NÃO VERIFICADO** = sem como medir, com o motivo. "Função" ou "edge" é edge function; "RPC" é função do banco chamável pela API; "retrato" é a coleta do banco publicada na branch `contexto` (25/12, 06:49 UTC).
>
> Banco medido ao vivo em 25/12/2026, 07:42 a 08:00 UTC, só com SELECT de catálogo, contagens e agregados. Nenhum valor de linha de negócio ou de segredo foi lido. Contadores de uso acumulam desde 06/10/2026.

---

### 4. Banco de Dados: nota 6,0 (28/11: 6)

**Por que essa nota**
- Subiu: RLS em 272 de 272 tabelas de `public`; as 418 funções SECURITY DEFINER têm `search_path` fixo; as 7 views usam `security_invoker`; nenhuma coluna float, `money` ou timestamp sem fuso; existe `supabase/schema-baseline.sql` (regerado em 23/12); um backup lógico foi restaurado uma vez, em 13/12 (`docs/DR.md` §4, relato do repo).
- Não subiu porque a produção continua atrás da `main` (7 migrations), e uma delas deixa uma tela já publicada sem a tabela de que precisa.
- O monitor que deveria avisar de cron quebrado falha em 100% das execuções, e 1 em cada 6 chamadas HTTP internas do banco bate numa edge que não existe.
- Os gaps estruturais de 28/11 cresceram: FKs sem índice de 5 para 27, índices duplicados de 11 para 14, tabelas de 226 para 272, das quais 191 sem nenhuma linha.
- Não é menor porque a base de segurança do schema é sólida e o banco é pequeno (297 MB), o que torna tudo isto barato de corrigir.

**Situação dos gaps de 28/11**

| Gap de 28/11 | Situação | Evidência de hoje |
|---|---|---|
| Repo × ledger | PARCIAL | Ao vivo: 302 versões no ledger, 755 arquivos no repo, 0 versões no ledger sem arquivo. 453 arquivos sem ledger: 446 no passivo congelado e 7 novos |
| DDL aplicado fora do fluxo (2 migrations) | RESOLVIDO | `20261122180000` e `20261122210000` agora estão no ledger |
| Produção atrás da `main` | ABERTO (era 1, agora 7) | Ver achado 4.2. `20261127120000` foi aplicada |
| `Migration ledger drift` vermelho sem avisar | ABERTO / PIOROU | Das 8 últimas execuções concluídas, 6 falharam. As de 24/12 e 25/12 estão paradas em `waiting` (aguardando liberação do environment `construction`), ou seja, a checagem diária não roda |
| Nenhum replay do schema no CI | PARCIAL | `schema-baseline-drift.yml` existe, mas as 2 execuções agendadas (15/12 e 22/12) falharam. Não há job que reconstrua o banco do zero |
| Dinheiro `numeric` sem escala (29 colunas) | ABERTO | 30 colunas ao vivo, entre elas `quotes.total/subtotal/discount_amount/total_cost`, `quote_items.unit_price/subtotal`, `orders.total` |
| `sicoob_orders.total_amount` aceita NULL e tem escala diferente | ABERTO | Ao vivo: `numeric(12,2)` NULL; componentes `numeric(14,2)` NOT NULL. 0 linhas nulas hoje |
| Status sem CHECK | PARCIAL | `quotes.status` é validado pelo trigger `validate_status_fields`; `sicoob_orders.status`, só na transição (UPDATE). 43 colunas de status/tipo sem CHECK (critério de nome mais estreito que o de 28/11, que contou 85) |
| Enums sem uso | ABERTO | `quote_status` e `order_status` existem e nenhuma coluna usa |
| FKs sem índice (5) | PIOROU | 27 sem índice algum; 42 se contar as cobertas só por índice parcial |
| Colunas `*_id` sem FK (94) | ABERTO | 96. `quotes.seller_id` é NOT NULL e continua sem FK |
| Índices duplicados (11) | PIOROU | 14 grupos exatos (ex.: `idx_sicoob_orders_id_text` = PK, `idx_profiles_user_id` = `profiles_user_id_key`) |
| Índices nunca usados (220 de 414) | PIOROU | 315 de 602 não únicos (10 MB) |
| Telemetria sem retenção | ABERTO | `telemetry_events` 48 MB / 101.733 linhas; `query_telemetry` 44 MB / 65.065. Nenhum dos 14 crons de limpeza toca nelas |
| Auditoria particionada, retenção por DELETE | ABERTO | `cleanup_security_logs` apaga `admin_audit_log` > 365 dias por DELETE; partições até 2027-03 |
| Cadeia de triggers | ABERTO | `quotes` 21 (era 18), `sicoob_orders` 16 (era 15), `orders` 11, `pa_budgets` 9. `tg_sicoob_order_budget_after_insert` ainda faz UPDATE na própria linha |
| Tabelas mortas e sem COMMENT | ABERTO | 191 tabelas sem linha nem inserção desde 06/10; 34 de 272 comentadas; 95 de 476 funções comentadas |
| Backup, PITR, seed | PARCIAL | WAL arquivando (56.809 segmentos, última falha 31/10). Janela de PITR **NÃO VERIFICADA** (só no painel). Restore feito uma vez, à mão. O workflow `prova-de-restore.yml` nunca rodou (0 execuções). Versionamento de arquivos desligado. Sem `supabase/seed.sql` |

**Achados novos**

**4.1 [ALTA] O monitor de cron quebrado está quebrado.** Se uma rotina agendada parar, ninguém é avisado.
- Ao vivo: `sicoob-cron-job-health` falhou em 84 de 84 execuções desde 21/12 20:07 UTC. Erro: `column d.jobname does not exist`.
- Causa: `supabase/migrations/20261216230000_plc35_alertas_operacionais.sql:85,89` lê `jobname` de `cron.job_run_details`, que só tem `jobid`.
- O teste não pegou porque a simulação cria uma tabela falsa com a coluna `jobname` (`scripts/qa/simular-plc35-alertas-operacionais.py:140-142`).
- São as únicas falhas de cron dos últimos 7 dias; os outros 40 jobs não registraram falha.

**4.2 [ALTA] Produção atrás da `main` em 7 migrations, com efeito no produto.** O usuário vê telas que dependem de algo que não existe no banco.

| Migration sem ledger | Na allowlist? | Efeito hoje |
|---|---|---|
| `20261224190000_cria_tabela_local_products` | sim | Ao vivo: `to_regclass('public.local_products')` é nulo. `src/lib/local-products.ts` e `LocalProductsManager.tsx` usam a tabela: a importação em massa de produtos falha |
| `20261222203000_sic056_expiracao_automatica_orcamento` | não | Orçamento vencido não expira e segue aprovável pelo lado interno |
| `20261222210000_sic002_papel_central` | não | Papel da Central sem efeito |
| `20261223235500_sic080_recompra_herda_arte_aprovada` | não | Recompra nasce sem a arte aprovada |
| `20261218250000_db32_crons_hardening_em_producao` | não | Ao vivo: `snapshot-hardening-daily`, `hardening-regression-check-daily` e `auto-block-extreme-offenders` não existem em `cron.job`; `hardening_health_snapshots` tem 0 linhas. O próprio arquivo diz que a tela afirma que a autodefesa está ativa |
| `20261218240000_var102_crons_watchers_e_filas` | não | Crons de fila e vigilância não criados por ela |
| `20261218260000_var162_realtime_chaves_mcp` | não | `mcp_api_keys` fora da publicação realtime |

As 6 fora da allowlist não serão aplicadas nem que o workflow rode.

Três PRs abertas mexem nisso: #1212 (SIC-002 e SIC-056) e #1213 (os 3 de 18/12) trazem versões novas dessas migrations. A #1235 usa o mesmo número de versão `20261224190000` para outro arquivo: precisa renumerar antes de entrar, senão uma das duas não é registrada.

**4.3 [ALTA] O banco chama edges que não existem.** O roteador de webhooks de entrada e o monitor de erros não funcionam, e o cron aparece como "succeeded".
- Ao vivo, `net._http_response` nas últimas 6 horas: 1.041 respostas 200, 216 respostas 404 (`Requested function was not found`) e 3 timeouts, isto é, 17% de 404.
- O padrão de minutos bate com `inbound-webhook-processor` (a cada 2 min) e com um job de 10 em 10 min. `error-monitor` é o provável, pois `docs/pendencias/EDG-55-*.md` e `inventario/estado/banco.json` listam as duas como não publicadas.
- Causa registrada no repo: teto de funções do plano Supabase (erro 402).

**4.4 [MÉDIA] Privilégio padrão abre toda função e tabela nova.** Cada migration nova pode expor uma rotina interna sem querer.
- Ao vivo, `pg_default_acl` do papel `postgres` dá EXECUTE a `anon` e `authenticated` em função nova, e leitura e escrita em tabela nova. `REVOKE ... FROM PUBLIC` não desfaz isso.
- Efeito concreto: 12 SECURITY DEFINER executáveis por `anon`, entre elas `check_cron_jobs_failing()` e `check_rls_denials()`, que a migration pretendia restringir a `service_role` (`20261216230000...:126-127`). `check_rls_denials()` devolve nomes de tabela e contagens a quem não tem login.
- 202 das 272 tabelas têm permissão de escrita para `anon`; quem segura é só a RLS.

**4.5 [MÉDIA] Qualquer usuário logado lê os cadastros espelhados.** Um comprador de cooperativa pode baixar a lista de fornecedores e de colaboradores da empresa.
- `espelho_fornecedores` (1.944 linhas), `espelho_transportadoras` (388) e `espelho_colaboradores` (16) têm policy SELECT `USING (true)` para `authenticated`. Origem: `supabase/migrations/20261203010000_espelho_de_cadastros_externos.sql:174-177`.
- As colunas incluem CNPJ, condição de pagamento, perfil de preço, tabela de frete e, em colaboradores, nome, e-mail corporativo, matrícula e data de admissão.
- Atenuante: as contas de perfil cooperado existentes são de teste; vira exposição real no primeiro cooperado.

**4.6 [MÉDIA] Policies comparam a coluna errada e travam a edição do CMS.** Blog, portfólio e configuração do site só podem ser editados por no máximo uma conta.
- 36 policies usam `profiles.id = auth.uid()`, mas ao vivo só 2 de 14 perfis têm `id = user_id` (entre as 3 contas de gestão, 1).
- Em `blog_posts`, `portfolio_items` e `cms_config`, esse é o único caminho de escrita (`src/hooks/useBlogPosts.ts:69`, `usePortfolioItems.ts:57`). O mesmo defeito já foi corrigido em outro lugar (`20261219040000...:5-12`).
- Falha para o lado seguro: nega, não vaza.

**4.7 [MÉDIA] Webhooks de saída de orçamento nunca sairiam.** Se o dono cadastrar um webhook, nada chega e nenhuma tela mostra erro.
- `dispatch_quote_webhook_event` e `retry_failed_webhook_deliveries` chamam `extensions.http_post` (`20261029213000_secure_webhook_dispatcher_callers.sql:175,345`). Ao vivo só existe `net.http_post`.
- As duas têm `EXCEPTION WHEN OTHERS`, então o erro vira WARNING no log. Latente: `outbound_webhooks` tem 0 linhas.

**4.8 [MÉDIA] Lixo e retenção.** O banco cresce com dado que ninguém usa, parte dele pessoal.
- Era 189 MB em 28/11 e está em 297 MB.
- `_backup_workspace_notifications_20261202` ocupa 34 MB; `workspace_notifications` ocupa 47 MB com 24 linhas vivas (espaço não devolvido depois do laço de notificações).
- `notification_logs`: 79.572 linhas em 3 semanas, sem retenção. `login_attempts`: 8.023 linhas com e-mail e IP desde junho, sem retenção.
- 6 tabelas `_backup_*` ao todo, sem data de descarte.
- `telemetry_events` aceita INSERT de `anon` com `WITH CHECK` verdadeiro e sem limite de tamanho: quem tiver a chave pública pode encher o banco.

**4.9 [BAIXA] Rotinas caras e escrita inútil.**
- `monitor_sicoob_approval_worker()` é a consulta mais cara: 56.266 chamadas, média 796 ms, 44.801 s no total. Vigia uma fila com 0 entregas e 43.199 registros de disparo.
- `profiles.last_login_at` recebeu 105.442 UPDATEs para 14 perfis: `src/hooks/auth/useUserProfile.ts:22` grava a cada leitura do perfil, não a cada login.
- A tela de telemetria lê `query_telemetry` com média de 1,4 s por consulta.

**4.10 [BAIXA] Buckets sem limite.** Dos 14 buckets, 13 não restringem tipo de arquivo e 4 não têm limite de tamanho (`exports`, `order-documents`, `proposals`, `sicoob-order-documents`). Só `avatars` é público. Todos têm 0 objetos. 31 policies de Storage chamam `auth.uid()` por linha.

**Checklist**

| Item | Situação | Evidência |
|---|---|---|
| Normalização | parcial | Modelos paralelos: `orders` × `sicoob_orders`, `pontos_atendimento` × `postos_atendimento` |
| Migrations versionadas e reproduzíveis | parcial | 302 no ledger; 7 pendentes; reconstrução só pelo baseline, sem prova no CI |
| Índices | parcial | 992 índices; 27 FKs sem índice, 14 duplicados, 315 sem uso |
| FKs com ON DELETE | parcial | 280 FKs: 118 CASCADE, 75 NO ACTION implícito, 47 SET NULL, 40 RESTRICT |
| Constraints | parcial | Verba e pagamento bem cobertos; `quotes` e `quote_items` não |
| Tipos corretos | parcial | Sem float nem timestamp sem fuso; 30 colunas de dinheiro sem escala |
| Partitioning | ✔ | `admin_audit_log` por mês (18 partições), cron mensal |
| Backup com teste de restore | parcial | Um teste manual em 13/12; PITR não verificado; workflow nunca executado |
| Pooling | ✔ | 20 conexões de 60 no momento da medição; timeouts: anon 3 s, authenticated 8 s |
| Seed | ✘ | Sem `supabase/seed.sql` |
| Naming | parcial | 221 policies com nome de hash (`sicoob_merged_*`); mistura de PT e EN |
| Views e funções comentadas | ✘ | 95 de 476 funções; 3 de 7 views |
| Trigger chains | parcial | 21 em `quotes`, 16 em `sicoob_orders` |
| Objetos mortos | ✘ | 191 tabelas vazias, 6 backups, funções substituídas (`tg_quote_respects_pa_alcada`) |

**Gaps para 10/10:** produção igual à `main` com alarme que chega; monitor de cron funcionando; nenhuma chamada a edge inexistente; privilégio padrão fechado; replay do zero no CI; restore recorrente com PITR confirmado; retenção em toda tabela de log; escala única para dinheiro; índices saneados; tabelas mortas removidas.

**Ações corretivas**

1. **[P0] Consertar o monitor de cron** · Impacto alto · Esforço baixo · Migration · nova migration e `scripts/qa/simular-plc35-alertas-operacionais.py`
   ```sql
   SELECT j.jobname, count(*), max(d.start_time), max(d.return_message)
     FROM cron.job_run_details d JOIN cron.job j ON j.jobid = d.jobid
    WHERE d.start_time > now() - v_janela AND d.status = 'failed'
    GROUP BY j.jobname HAVING count(*) >= 1
   ```
   O limite de 2 falhas por hora não pega job horário ou diário; baixar para 1 ou ampliar a janela. A simulação deve usar as colunas reais do pg_cron. *Aceite:* 24 h de `succeeded` e um aviso gerado por falha provocada em ambiente de teste.
2. **[P0] Aplicar ou descartar as 7 migrations** · alto · baixo · Processo/Migration (dono dispara) · `scripts/db/apply-sicoob-migrations.mjs`. Começar por `local_products`. Revisar as outras 6, incluir na allowlist ou remover. *Aceite:* `check-migration-ledger-drift.mjs` sai com 0 e a importação de produtos grava.
3. **[P0] Destravar o alarme de deriva** · alto · baixo · Config · environment `construction`. Usar um environment só de leitura, sem aprovação manual, para os jobs agendados, e abrir issue ou avisar em caso de falha. *Aceite:* 7 dias seguidos concluídos.
4. **[P1] Resolver as edges ausentes** · alto · médio · Config (custo é decisão do dono). Liberar vaga ou desagendar os crons `inbound-webhook-processor` e `sicoob-error-monitor` enquanto a edge não existir; alertar quando `net._http_response` tiver 4xx/5xx repetido. *Aceite:* 0 respostas 404 em 24 h.
5. **[P1] Fechar o privilégio padrão** · alto · médio · Migration
   ```sql
   ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
     REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated;
   ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
     REVOKE INSERT, UPDATE, DELETE ON TABLES FROM anon;
   REVOKE EXECUTE ON FUNCTION public.check_cron_jobs_failing(), public.check_rls_denials()
     FROM PUBLIC, anon, authenticated;
   ```
   Testar antes: funções usadas em policy precisam de GRANT explícito. *Aceite:* `anon` executa só as RPCs públicas previstas.
6. **[P1] Restringir os espelhos** · médio · baixo · Migration. Trocar `USING (true)` por checagem de papel interno; a tela de usuários e a de fornecedores são administrativas. *Aceite:* comprador recebe 0 linhas nas 3 tabelas.
7. **[P1] Corrigir as 36 policies** · médio · médio · Migration. Usar `has_role(...)` ou `profiles.user_id = (SELECT auth.uid())`. *Aceite:* admin edita blog, portfólio e CMS; vendedor é recusado.
8. **[P2] Trocar `extensions.http_post` por `net.http_post`** nas 2 funções · médio · baixo · Migration. *Aceite:* webhook de teste gera linha em `net.http_request_queue`.
9. **[P2] Retenção** · médio · baixo · Migration. 90 dias para `telemetry_events`, `query_telemetry`, `notification_logs` e `login_attempts`; limite de tamanho no INSERT anônimo; `VACUUM FULL` em `workspace_notifications` fora do horário. *Aceite:* banco abaixo de 200 MB e crons ativos.
10. **[P2] Dinheiro e índices** · médio · médio · Migration. `numeric(14,2)` nas 30 colunas (tabelas vazias ou quase), `total_amount NOT NULL`, 27 índices de FK, DROP dos 14 duplicados.
11. **[P2] Backup recorrente** · alto · médio · Processo. Rodar `prova-de-restore.yml` uma vez por mês e confirmar o PITR no painel. *Aceite:* uma execução verde e a janela registrada em `docs/DR.md`.
12. **[P3] Limpeza** · baixo · médio · Migration destrutiva (dono). Prazo para os `_backup_*`; DROP das tabelas sem uso no código depois de cruzar com `inventario/estado/banco.json`.
13. **[P3] Gravar `last_login_at` só no evento de login** · baixo · baixo · Código · `src/hooks/auth/useUserProfile.ts:22`.

---

### 6. Integridade de dados: nota 6,5 (28/11: 7)

**Por que essa nota**
- Melhorou: desconto em R$ e vendedor sem linha agora caem no limite (texto conferido ao vivo); a verba do PA ganhou trilha e trava de autoridade; a competência usa o fuso de Brasília; a edição de orçamento ficou idempotente.
- Os dados estão consistentes: 14 pedidos, 0 divergência entre total e itens, 0 entre agregado e livro de verba, 0 verba estourada, 0 órfão.
- Cai meio ponto porque a trava de alçada e verba no orçamento, dada como entregue, nunca dispara (6.1), e porque a trilha de pedido aceita registro forjado (6.2).
- Cinco gaps de 28/11 seguem abertos: teto da cooperativa sem trilha, número de orçamento duplicável, CHECKs, histórico em CASCADE e webhook sem deduplicação.
- A queda vem do acesso ao banco ao vivo, que faltou em 28/11, mais do que de regressão. Não é menor porque o núcleo (livro imutável, travas, total refeito no servidor) funciona.

**Situação dos gaps de 28/11**

| Gap de 28/11 | Situação | Evidência de hoje |
|---|---|---|
| Alçada de desconto desligada sem linha | RESOLVIDO | Ao vivo, `validate_quote_real_discount`: `COALESCE(v_max_allowed, c_default_limit)`, padrão 5. `seller_discount_limits` segue com 0 linhas: todos no padrão |
| Desconto em R$ fura a alçada | RESOLVIDO | Usa `GREATEST(discount_amount, percentual)` (`20261207430000`) |
| Verba do PA sem trilha | PARCIAL | `registrar_ajuste_verba_pa` grava em `pa_budget_adjustments`. Fechar ou reabrir competência não é registrado; DELETE também não; a trilha cai em CASCADE com a verba |
| Teto da cooperativa sem trilha | ABERTO | `cooperativa_budgets` só tem 2 triggers (`updated_at` e piso). O front grava direto (`src/services/sicoob/cooperativaBudgetService.ts:91-98`) |
| Número de orçamento duplicável | ABERTO | Ao vivo: `generate_quote_number` faz `MAX()+1` sem lock; nenhum índice em `quote_number`. O ano sai de `now()` em UTC |
| CHECK em quantidade, preço e total | ABERTO | `quote_items` não tem CHECK de `quantity`/`unit_price`; `quotes` não tem de `total`, `discount_percent` nem `discount_amount`. `sicoob_order_items` tem |
| `sicoob_order_items.order_id` aceita NULL | ABERTO | Nullable; 0 linhas nulas |
| CNPJ sem UNIQUE | ABERTO | `cooperativas.cnpj` nullable e sem UNIQUE; as 2 linhas estão sem CNPJ |
| Trilhas em CASCADE | ABERTO | `quote_history` e `quote_audit_logs` caem com `quotes`; `sicoob_order_history` e `sicoob_order_item_logs`, com o pedido. `QuoteService.ts:512` ainda faz DELETE físico |
| Pedido entregue → cancelado | ABERTO (decisão do dono) | `validate_order_status_transition` mantém `"delivered": ["completed","cancelled"]` |
| Deduplicação de webhook de entrada | ABERTO | `inbound_webhook_events` só tem a PK; `webhook-inbound/index.ts:119` insere sempre |
| Competência da verba em UTC | RESOLVIDO | As 4 funções vivas usam `AT TIME ZONE 'America/Sao_Paulo'` |
| Validade do orçamento em UTC | ABERTO | `get_public_quote_approval` e `apply_local_quote_approval_response_core_20261013` comparam com `CURRENT_DATE`, e o banco está em UTC: o link deixa de responder às 21h |

**Achados novos**

**6.1 [ALTA] A trava de alçada e verba no orçamento nunca dispara.** Um orçamento acima da alçada do PA ou da verba do mês pode ser enviado sem recusa do servidor.
- `quote_respects_pa_alcada` começa com `IF current_user IN ('postgres', ...) THEN RETURN NEW` (`20261219040000_pla_t056_verba_mensal_do_pa_no_servidor.sql`).
- Ela só interessa quando o status vira `pending`, `sent`, `pending_approval` ou `pending_singular_approval`. O trigger `guard_quote_governance_write` só deixa o status mudar quando `current_user` é o dono da tabela, que é `postgres`.
- Ao vivo, todas as funções que alteram o status (`bulk_update_quote_status_atomic_core_20261013`, `request_discount_approval_atomic_core_20261013` e outras) são SECURITY DEFINER de `postgres`. Logo a função sai na primeira linha em todo caminho possível.
- Nenhuma delas confere verba ou alçada por conta própria (`assert_quote_transition` também não).
- Os cenários passam porque fazem `UPDATE quotes SET status` como `authenticated` (`tests/scenarios/quote-pa-alcada.scenario.mjs:127`), caminho que a produção recusa.
- Atenuante: na conversão em pedido, a verba e a aprovação são exigidas pelo servidor.
- Base: catálogo de produção, só leitura, e reprodução em Postgres local descartável (Anexo E, 11-N1).

**6.2 [MÉDIA] Trilha de pedido aceita registro forjado.** Qualquer logado pode inserir uma linha dizendo que um pedido de outra cooperativa mudou de status.
- `sicoob_order_history` tem policy INSERT só com `auth.uid() = user_id` (`20260502150619_*.sql:16-19`) e `authenticated` tem permissão de INSERT. Não confere o pedido, nem se a transição ocorreu.
- `order_audit_events` aceita INSERT de qualquer `authenticated`, sem nenhuma condição.
- Exige conhecer o UUID do pedido. UPDATE e DELETE estão bloqueados.

**6.3 [MÉDIA] Consulta de verba e de itens de pedido sem conferir o escopo.** Quem tiver o UUID lê a verba de outro PA ou os itens de pedido alheio.
- `pa_verba_estado_para_orcamento(uuid, ...)` e `check_budget_availability(uuid, numeric)`: SECURITY DEFINER, executáveis por `authenticated`, sem checagem de vínculo. O UUID é fácil: a policy de `postos_atendimento` deixa qualquer logado ler os PAs ativos.
- `get_sicoob_order_items_distribution_balance(uuid)`: o `EXISTS (SELECT 1 FROM sicoob_orders ...)` não filtra nada, porque a função roda como dona e ignora a RLS (`20261211130000_plb23_distribuicao_manual_destino.sql:162`).

**6.4 [MÉDIA] Qualquer logado pode apagar alertas de segurança dos outros.** `cleanup_workspace_notification_alerts(1, 1)` apaga os avisos de `security`, `access_denied` e `integrations` de todos os usuários, deixando só o mais recente por assunto.
- Ao vivo: SECURITY DEFINER, `authenticated` executa. A migration queria só `service_role` (`20261202143000...:77-78`), mas o privilégio padrão (4.4) manteve o acesso.

**6.5 [MÉDIA] A correção do upload de imagens foi anulada por outra policy.** Qualquer logado ainda grava qualquer tipo de arquivo, inclusive na pasta `verified/`, que significa "passou pelo antivírus".
- `20261218180000_aud10_06_storage_personalization_upload.sql` criou a policy restrita, mas ao vivo sobrou "Acesso de inserção para usuários autenticados em personaliza…", com `CHECK (bucket_id = 'personalization-images')`. Policies permissivas somam por OU.
- Origem: `20260427213631_*.sql:23`; o Postgres corta o nome em 63 bytes. A asserção da migration só procura a policy pelo outro nome.

**6.6 [MÉDIA] Não há verba cadastrada depois de outubro.** Nenhum pedido novo consegue entrar no ciclo de compra hoje.
- Ao vivo, `pa_budgets` tem 6 linhas, nas competências 2026-08, 09 e 10. `tg_sicoob_order_budget_after_insert` recusa pedido sem verba na competência.
- É a regra funcionando, mas nenhum aviso antecipa a virada do mês. As 2 cooperativas têm mês com verba de PA e sem teto cadastrado, e nesse caso o teto não limita.

**6.7 [BAIXA] 7 pedidos dentro do ciclo sem lançamento no livro de verba.** Parecem carga de teste anterior ao livro. Mudar o status deles pode exigir saldo de competência antiga.

**6.8 [BAIXA] MFA na escrita de papéis e credenciais só vale para quem já tem fator.** `assert_aal2_for_privileged_write` libera quem não cadastrou MFA. Ao vivo: 1 de 2 contas admin e 1 de 2 dev têm fator (as outras são de teste). `secret_value` não é legível por `authenticated` (conferido).

**6.9 [BAIXA] Mensagem de recusa de desconto sai com texto quebrado.** `'%.2f%%'` não é formato válido no RAISE do plpgsql: o vendedor lê algo como "10.00.2f%" (`20261207430000...:97`).

**Checklist**

| Item | Situação | Evidência |
|---|---|---|
| Transações atômicas | ✔ | `save_quote_atomic`, `pa_budget_apply_state` com `FOR UPDATE` |
| Idempotência | parcial | Orçamento, pedido e recompra sim; webhook de entrada não |
| Validação server-side em todas as escritas | parcial | 6.1; sem CHECK em `quote_items` |
| Consistência por FK | parcial | 96 `*_id` sem FK; 1 constraint não validada (`sicoob_document_registry`) |
| Soft × hard delete | parcial | `quotes` tem `deleted_at`, e o front ainda apaga de fato |
| Concorrência | ✔ | `row_version` esperado nas RPCs; travas na verba |
| Deduplicação / upsert | parcial | Falta em `quote_number`, CNPJ e webhook |
| Sanitização | parcial | ver dimensões 16 e 19 |
| Encoding | ✔ | Nenhum problema encontrado no schema |
| NULL | parcial | `total_amount` e `order_id` aceitam NULL |
| Audit log | parcial | Papéis e verba do PA sim; teto da cooperativa, limites de desconto e fechamento não |

**Gaps para 10/10:** alçada e verba valendo no envio do orçamento, provadas pelo caminho real; trilha que ninguém forja nem apaga; toda mudança de dinheiro auditada; número único; CHECKs; webhook deduplicado; validade no fuso de Brasília.

**Ações corretivas**

1. **[P0] Fazer a alçada do orçamento valer** · Impacto alto · Esforço médio · Migration e Teste · nova migration, `tests/scenarios/quote-pa-alcada.scenario.mjs`. Trocar o teste de `current_user` por ausência de sessão humana:
   ```sql
   IF auth.uid() IS NULL THEN RETURN NEW; END IF;  -- cron e service_role
   ```
   Decidir antes se a aprovação da Singular e o admin ficam isentos. O cenário deve usar `bulk_update_quote_status_atomic` com todos os triggers ativos. *Aceite:* a RPC recusa com 23514 um orçamento acima da alçada ou da verba.
2. **[P0] Remover a policy de upload que sobrou** · médio · baixo · Migration. Apagar pela condição, não pelo nome:
   ```sql
   DO $$ DECLARE p record; BEGIN
     FOR p IN SELECT policyname FROM pg_policies
       WHERE schemaname='storage' AND tablename='objects' AND cmd='INSERT'
         AND with_check = '(bucket_id = ''personalization-images''::text)'
     LOOP EXECUTE format('DROP POLICY %I ON storage.objects', p.policyname); END LOOP;
   END $$;
   ```
   *Aceite:* sobra uma policy de INSERT no bucket e gravar em `verified/` é recusado.
3. **[P1] Fechar as RPCs sem escopo** · médio · baixo · Migration. REVOKE de `authenticated` em `cleanup_workspace_notification_alerts` e `check_budget_availability`; checar vínculo dentro de `pa_verba_estado_para_orcamento`; usar `sicoob_current_actor_can_read_order(p_order_id)` na de itens. *Aceite:* usuário de outra cooperativa recebe erro ou 0 linhas.
4. **[P1] Trilha só pelo servidor** · médio · baixo · Migration. DROP da policy INSERT de `sicoob_order_history` e `order_audit_events` para `authenticated`, depois de conferir se alguma tela insere direto; FKs de histórico em RESTRICT. *Aceite:* INSERT direto dá 42501.
5. **[P1] Auditar o teto da cooperativa** · alto · baixo · Migration. Trigger AFTER INSERT/UPDATE/DELETE em `cooperativa_budgets` e `seller_discount_limits`; incluir `fechada_em` e DELETE em `registrar_ajuste_verba_pa`. *Aceite:* cada mudança gera linha com antes, depois e autor.
6. **[P1] Número único** · alto · baixo · Migration
   ```sql
   PERFORM pg_advisory_xact_lock(hashtext('quote_number'));  -- em generate_quote_number
   CREATE UNIQUE INDEX ux_quotes_quote_number ON public.quotes (quote_number);
   ```
   Conferir antes se versões do mesmo orçamento compartilham o número; se sim, incluir a versão no índice. `quotes` tem 0 linhas. *Aceite:* duas inserções simultâneas geram números diferentes.
7. **[P2] CHECKs** · médio · baixo · Migration. `quantity > 0`, `unit_price >= 0`, `total >= 0`, `discount_percent BETWEEN 0 AND 100`, `order_id NOT NULL`, UNIQUE em CNPJ normalizado.
8. **[P2] Validade no fuso certo** · médio · baixo · Migration. Comparar com `(now() AT TIME ZONE 'America/Sao_Paulo')::date`, definindo também como `valid_until` é gravado. *Aceite:* o link responde até 23:59 de Brasília.
9. **[P2] Deduplicar webhook de entrada** · médio · médio · Migration/Código. Coluna `delivery_id` com UNIQUE por endpoint; repetição devolve 200 sem reprocessar.
10. **[P2] Avisar competência sem verba** · médio · baixo · Migration/Código. Alerta no fim do mês ao gestor de compras.
11. **[P2] Decisão do dono:** pedido entregue pode ser cancelado devolvendo verba? Recomendação: não.
12. **[P3] Corrigir o texto do RAISE** · baixo · baixo · Migration. Usar um único `%` com o valor já formatado por `to_char`.

---

## Inventário do banco ao vivo (25/12/2026)

| Item | Total | 28/11 |
|---|---|---|
| Postgres | 17.6, fuso UTC | 17.6 |
| Tamanho | 297 MB (`public` 220 MB) | 189 MB |
| Tabelas em `public` | 272 (1 particionada + 18 partições); mais 2 em `private` | 245 |
| Colunas em `public` | 3.119 | 2.832 (critério de contagem pode diferir) |
| Views | 7, todas `security_invoker` | 5 |
| Funções em `public` | 476 (418 SECURITY DEFINER, 0 sem `search_path`); mais 2 em `private` | 397 |
| SECURITY DEFINER executáveis | `anon` 12, `authenticated` 192 | — |
| Triggers em `public` | 230 | 219 (critério pode diferir) |
| Policies | 742: 687 em `public` (26 restritivas), 53 em `storage`, 2 em outros schemas | 681 |
| Tabelas sem RLS / com RLS e sem policy | 0 / 3 (`_backup_quotes_bitrix_legado_20261221` e 2 em `private`): negam tudo | — |
| Índices em `public` | 992 | 917 |
| FKs | 280 | 233 |
| Enums | 7 | — |
| Migrations no ledger / no repo | 302 / 755 | 178 / 643 |
| Crons | 41, todos ativos | 21 |
| Falhas de cron em 7 dias | 84, todas de `sicoob-cron-job-health` | — |
| Buckets | 14 (1 público), 0 objetos | 14 |
| Realtime | 12 tabelas; identidade FULL em `custom_kits`, `discount_approval_requests`, `kit_comments`, `orders`, `quotes`, `sicoob_orders` | — |
| Usuários | 14 confirmados, 1 com login nos últimos 30 dias, 2 com MFA | ~10 |
| Papéis | vendedor 5, gerente_pa 3, admin 2, dev 2, gestor_compras 2, comprador_singular 1. 13 dos 15 vínculos são de contas com nome de teste | — |

| Tabela central | Linhas |
|---|---|
| `quotes`, `quote_items`, `quote_history`, `quote_audit_logs`, `orders` | 0 |
| `sicoob_orders` / itens / histórico | 14 / 28 / 29 |
| `cooperativas` / `postos_atendimento` / `sicoob_centrais` | 2 / 3 / 7 |
| `pa_budgets` / `pa_budget_entries` / `pa_budget_adjustments` | 6 / 6 / 0 |
| `cooperativa_budgets` | 1 |
| `sicoob_approval_requests` | 4 |
| `seller_discount_limits` | 0 |
| `integration_credentials` | 9 (só contagem) |
| `admin_audit_log` | 21.779; última linha em 31/10/2026 |
| `telemetry_events` / `query_telemetry` / `notification_logs` | 101.733 / 65.065 / 79.572 |

Sobre a última linha de `admin_audit_log`: `admin_config_audit` também para em 27/10, o que combina com a queda de uso. Não encontrei prova de que a gravação esteja quebrada, mas `audit_user_role_changes` engole erros com `EXCEPTION WHEN OTHERS`. Vale testar uma concessão de papel em ambiente de teste.

## Consultas usadas (principais)

```sql
-- falhas de cron
SELECT left(return_message,400), count(*), min(start_time), max(start_time)
  FROM cron.job_run_details WHERE status='failed' GROUP BY 1;
-- respostas HTTP do banco
SELECT status_code, timed_out, count(*) FROM net._http_response GROUP BY 1,2;
-- ledger (comparado com ls supabase/migrations)
SELECT version, name FROM supabase_migrations.schema_migrations;
-- SECURITY DEFINER sem search_path
SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname IN ('public','private') AND prosecdef AND NOT EXISTS
 (SELECT 1 FROM unnest(coalesce(proconfig,'{}')) x WHERE x LIKE 'search_path=%');
-- executáveis por anon
SELECT p.oid::regprocedure FROM pg_proc p WHERE pronamespace='public'::regnamespace
   AND prosecdef AND has_function_privilege('anon',p.oid,'execute');
-- perfis com id = user_id
SELECT count(*) FILTER (WHERE id=user_id), count(*) FROM profiles;
-- policies de INSERT no Storage
SELECT policyname, with_check FROM pg_policies WHERE schemaname='storage' AND cmd='INSERT';
-- http_post existente
SELECT n.nspname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE proname='http_post';
-- agregado de verba x livro
SELECT count(*) FROM pa_budgets b WHERE abs(coalesce(verba_reservada,0)+coalesce(verba_comprometida,0)
 +coalesce(verba_consumida,0)-coalesce((SELECT sum(valor) FROM pa_budget_entries e WHERE e.pa_budget_id=b.id),0))>0.01;
-- texto vigente
SELECT pg_get_functiondef('public.validate_quote_real_discount'::regproc);
```

## Limites e NÃO VERIFICADO

- PITR (contratação e janela), réplica e configuração do Auth: só no painel do Supabase.
- 6.2, 6.3, 6.4 e 6.5 foram confirmados por catálogo e código, sem executar. O 6.1 foi também reproduzido em Postgres local descartável (Anexo E, 11-N1).
- A atribuição do segundo 404 a `error-monitor` é inferida do intervalo de 10 min e da documentação do repo.
- "191 tabelas vazias" usa os contadores do Postgres (`n_live_tup = 0` e `n_tup_ins = 0`), não `count(*)` tabela a tabela.
- As execuções do GitHub Actions foram lidas pela API, só leitura.
