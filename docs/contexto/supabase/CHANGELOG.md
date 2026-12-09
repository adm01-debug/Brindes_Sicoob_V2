# CHANGELOG do snapshot Supabase

Diff semântico gerado a cada coleta em que algo mudou.

## 2026-12-09 02:51 UTC

- **functions** alterado (2): `public.enqueue_optimization(_title text, _description text, _category text, _priority integer)`, `public.has_role(_user_id uuid, _role app_role)`

## 2026-12-08 16:48 UTC

- **functions** alterado (9): `public.append_quote_history_note(p_quote_id uuid, p_action text, p_description text, p_field_changed text, p_old_value text, p_new_value text, p_metadata jsonb)`, `public.can_view_all_sales(_user_id uuid)`, `public.cleanup_old_notifications()`, `public.dispatch_sicoob_export_worker()`, `public.get_user_org_ids(_user_id uuid)`, `public.guard_quote_governance_write()`, `public.is_supervisor_or_above(_user_id uuid)`, `public.process_export_queue_v3()`, `public.save_quote_atomic(p_quote jsonb, p_items jsonb, p_quote_id uuid, p_expected_row_version integer, p_history jsonb)`

## 2026-12-08 04:18 UTC

- **functions** alterado (34): `public.assert_sicoob_approval_actor(p_actor_id uuid, p_order_id uuid, p_requester_id uuid, p_board_only boolean)`, `public.audit_rls_coverage()`, `public.check_hardening_status()`, `public.check_security_health()`, `public.check_webhook_delivery_health()`, `public.cleanup_old_notifications()`, `public.confirm_sicoob_order(p_order_id uuid, p_expected_status text)`, `public.convert_quote_to_sicoob_order(p_quote_id uuid)`, `public.create_sicoob_order_artwork_version(p_actor_id uuid, p_order_id uuid, p_file_path text, p_file_sha256 text, p_identity_snapshot jsonb)`, `public.current_user_cooperativa_id()`, `public.determine_sicoob_order_flow_status()`, `public.dispatch_sicoob_order_consolidation(p_consolidation_id uuid)`, `public.enqueue_notification_push(_user_id uuid, _title text, _message text, _type text, _category text, _action_url text, _metadata jsonb)`, `public.generate_sicoob_performance_report(_role_name text, _table_name text)`, `public.get_connections_hub_operational_evidence()`, `public.get_sicoob_order_approval_policy(p_order_id uuid)`, `public.get_unread_count()`, `public.get_webhook_delivery_summary(_minutes integer)`, `public.has_role(_user_id uuid, _role app_role)`, `public.is_dnd_active()`, `public.is_dnd_active(p_user_id uuid)`, `public.is_gestor_compras(_user_id uuid)`, `public.is_supervisor_or_above(_user_id uuid)`, `public.mark_all_notifications_read()`, `public.mark_notification_read(p_notification_id uuid)`, `public.notify_hardening_regression()`, `public.process_export_queue_v3()`, `public.request_sicoob_order_approval(p_order_id uuid, p_expected_status text, p_reason text, p_threshold numeric, p_is_escalated boolean)`, `public.seed_qa_scenario(scenario_name text)`, `public.sicoob_actor_can_manage_consolidation(p_actor_id uuid, p_cooperative_id uuid)`, `public.sicoob_actor_can_manage_fulfillment(p_actor_id uuid, p_order_id uuid)`, `public.sicoob_actor_can_request_approval(p_actor_id uuid, p_order_id uuid)`, `public.snapshot_hardening_status()`, `public.validate_quote_real_discount()`

## 2026-12-07 15:16 UTC

- **functions** adicionado (1): `public.check_webhook_delivery_health()`
- **functions** alterado (1): `public.get_webhook_delivery_summary(_minutes integer)`
- **lints** adicionado (1): `rpc_anon_executable:public.check_webhook_delivery_health()`

## 2026-12-07 03:34 UTC

- **functions** alterado (2): `public.desativar_ausentes_espelho(p_tabela text, p_ids uuid[])`, `public.dispatch_sincronizacao_cadastros()`

## 2026-12-06 22:31 UTC

- **colunas** adicionado (75): `public.espelho_colaboradores.ativo`, `public.espelho_colaboradores.cargo_nome`, `public.espelho_colaboradores.created_at`, `public.espelho_colaboradores.data_admissao`, `public.espelho_colaboradores.departamento_nome`, `public.espelho_colaboradores.email_corporativo`, `public.espelho_colaboradores.matricula`, `public.espelho_colaboradores.nome_completo`, `public.espelho_colaboradores.source_hash`, `public.espelho_colaboradores.source_id`, `public.espelho_colaboradores.status`, `public.espelho_colaboradores.synced_at`, `public.espelho_colaboradores.updated_at`, `public.espelho_fornecedores.api_url`, `public.espelho_fornecedores.ativo`, `public.espelho_fornecedores.categoria`, `public.espelho_fornecedores.cnpj`, `public.espelho_fornecedores.company_id`, `public.espelho_fornecedores.created_at`, `public.espelho_fornecedores.forma_pagamento`, `public.espelho_fornecedores.homologado`, `public.espelho_fornecedores.inscricao_estadual`, `public.espelho_fornecedores.logo_url`, `public.espelho_fornecedores.nome_crm`, `public.espelho_fornecedores.nome_fantasia`, `public.espelho_fornecedores.pedido_minimo`, `public.espelho_fornecedores.perfil_preco`, `public.espelho_fornecedores.prazo_entrega_medio`, `public.espelho_fornecedores.prazo_pagamento`, `public.espelho_fornecedores.produtos`, `public.espelho_fornecedores.razao_social`, `public.espelho_fornecedores.servicos`, `public.espelho_fornecedores.source_hash`, `public.espelho_fornecedores.source_id`, `public.espelho_fornecedores.status`, `public.espelho_fornecedores.supplier_id`, `public.espelho_fornecedores.synced_at`, `public.espelho_fornecedores.tem_integracao`, `public.espelho_fornecedores.tipo_fornecedor`, `public.espelho_fornecedores.updated_at` … (+35)
- **constraints** adicionado (6): `public.espelho_colaboradores.espelho_colaboradores_pkey`, `public.espelho_fornecedores.espelho_fornecedores_pkey`, `public.espelho_transportadoras.espelho_transportadoras_pkey`, `public.sincronizacoes_execucoes.sincronizacoes_execucoes_fonte_check`, `public.sincronizacoes_execucoes.sincronizacoes_execucoes_pkey`, `public.sincronizacoes_execucoes.sincronizacoes_execucoes_status_check`
- **cron jobs** adicionado (1): `48:sicoob-sincroniza-cadastros`
- **functions** adicionado (2): `public.desativar_ausentes_espelho(p_tabela text, p_ids uuid[])`, `public.dispatch_sincronizacao_cadastros()`
- **indexes** adicionado (11): `public.espelho_colaboradores_pkey`, `public.espelho_fornecedores_pkey`, `public.espelho_transportadoras_pkey`, `public.idx_espelho_colaboradores_cargo`, `public.idx_espelho_colaboradores_email`, `public.idx_espelho_fornecedores_ativo`, `public.idx_espelho_fornecedores_cnpj`, `public.idx_espelho_transportadoras_ativo`, `public.idx_espelho_transportadoras_uf`, `public.idx_sincronizacoes_execucoes_recente`, `public.sincronizacoes_execucoes_pkey`
- **policies (RLS)** adicionado (4): `public.espelho_colaboradores.leitura_autenticada`, `public.espelho_fornecedores.leitura_autenticada`, `public.espelho_transportadoras.leitura_autenticada`, `public.sincronizacoes_execucoes.leitura_autenticada`
- **tabelas** adicionado (4): `public.espelho_colaboradores`, `public.espelho_fornecedores`, `public.espelho_transportadoras`, `public.sincronizacoes_execucoes`

## 2026-12-06 13:19 UTC

- **functions** alterado (2): `public.log_quote_action(_quote_id uuid, _action text, _metadata jsonb)`, `public.search_products_semantic(_query text, _products jsonb, _limit integer)`

## 2026-12-05 21:53 UTC

- **cron jobs** adicionado (1): `47:webhook-retry-failed`
- **functions** alterado (3): `public.audit_security_definer_acl()`, `public.get_industry_top_products(_company_ids text[], _days integer, _limit integer)`, `public.retry_failed_webhook_deliveries()`
- **vault secrets (nomes)** adicionado (1): `webhook_dispatcher_secret`

## 2026-12-05 14:19 UTC

- **functions** alterado (13): `private.quote_price_payload_hash(p_quote jsonb, p_items jsonb, p_history jsonb)`, `public._trava_pa_da_verba(p_pa_id uuid)`, `public.check_rate_limit(_identifier text, _endpoint text, _max_requests integer, _window_seconds integer, _block_duration_seconds integer)`, `public.determine_sicoob_order_flow_status()`, `public.enqueue_notification_push(_user_id uuid, _title text, _message text, _type text, _category text, _action_url text, _metadata jsonb)`, `public.get_sicoob_order_approval_policy(p_order_id uuid)`, `public.has_role(_user_id uuid, _role app_role)`, `public.is_admin(_user_id uuid)`, `public.is_gerente_pa(_user_id uuid)`, `public.is_gestor_compras(_user_id uuid)`, `public.retry_failed_webhook_deliveries()`, `public.sicoob_actor_can_approve(p_actor_id uuid, p_order_id uuid, p_board_only boolean)`, `public.trg_workspace_notification_push()`

## 2026-12-04 22:39 UTC

- **functions** alterado (1): `public.pa_budget_close_competence(p_pa_id uuid, p_ano integer, p_mes integer, p_fechar boolean)`

## 2026-12-04 03:44 UTC

- **functions** alterado (2): `public.has_role(_user_id uuid, _role app_role)`, `public.is_supervisor_or_above(_user_id uuid)`
- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages`
- **realtime** removido (7): `supabase_realtime_messages_publication:realtime.messages_2026_11_26`, `supabase_realtime_messages_publication:realtime.messages_2026_11_27`, `supabase_realtime_messages_publication:realtime.messages_2026_11_28`, `supabase_realtime_messages_publication:realtime.messages_2026_11_29`, `supabase_realtime_messages_publication:realtime.messages_2026_11_30`, `supabase_realtime_messages_publication:realtime.messages_2026_12_01`, `supabase_realtime_messages_publication:realtime.messages_2026_12_02`

## 2026-12-02 15:51 UTC

- **colunas** adicionado (11): `private._backup_workspace_notifications_20261202.action_url`, `private._backup_workspace_notifications_20261202.category`, `private._backup_workspace_notifications_20261202.created_at`, `private._backup_workspace_notifications_20261202.id`, `private._backup_workspace_notifications_20261202.is_read`, `private._backup_workspace_notifications_20261202.message`, `private._backup_workspace_notifications_20261202.metadata`, `private._backup_workspace_notifications_20261202.recencia`, `private._backup_workspace_notifications_20261202.title`, `private._backup_workspace_notifications_20261202.type`, `private._backup_workspace_notifications_20261202.user_id`
- **tabelas** adicionado (1): `private._backup_workspace_notifications_20261202`

## 2026-12-02 01:30 UTC

- **cron jobs** adicionado (2): `44:sicoob-quote-followup`, `45:sicoob-ownership-audit`
- **functions** adicionado (2): `public.dispatch_sicoob_ownership_audit()`, `public.dispatch_sicoob_quote_followup()`
- **functions** alterado (3): `public.audit_ownership_orphans(_triggered_by text)`, `public.cleanup_old_notifications()`, `public.enqueue_notification_push(_user_id uuid, _title text, _message text, _type text, _category text, _action_url text, _metadata jsonb)`
- **migrations** adicionado (1): `20261202013000_agenda_followup_e_auditoria_de_dono`

## 2026-12-02 00:48 UTC

- **cron jobs** adicionado (2): `42:notification-queue-dispatch`, `43:sicoob-price-watchers`
- **functions** adicionado (2): `public.dispatch_notification_queue()`, `public.dispatch_sicoob_price_watchers()`
- **functions** alterado (7): `public.get_industry_top_products(_company_ids text[], _days integer, _limit integer)`, `public.get_unread_count()`, `public.is_dnd_active()`, `public.is_dnd_active(p_user_id uuid)`, `public.is_supervisor_or_above(_user_id uuid)`, `public.mark_all_notifications_read()`, `public.mark_notification_read(p_notification_id uuid)`
- **indexes** adicionado (2): `public.idx_notification_digests_due`, `public.idx_scheduled_notifications_due`
- **lints** adicionado (4): `policy_auth_fn_not_wrapped:storage.objects.Owner manages personalization secondary`, `policy_auth_fn_not_wrapped:storage.objects.Supervisor reads qa evidences`, `policy_auth_fn_not_wrapped:storage.objects.Supervisor removes qa evidences`, `policy_auth_fn_not_wrapped:storage.objects.Supervisor uploads qa evidences`
- **lints** removido (7): `policy_auth_fn_not_wrapped:storage.objects.Admins can upload QA evidences`, `policy_auth_fn_not_wrapped:storage.objects.Authenticated Upload Secondary`, `rpc_anon_executable:public.get_industry_top_products(_company_ids text[], _days integer, _limit integer)`, `secdef_mutable_search_path:public.get_unread_count()`, `secdef_mutable_search_path:public.is_dnd_active(p_user_id uuid)`, `secdef_mutable_search_path:public.mark_all_notifications_read()`, `secdef_mutable_search_path:public.mark_notification_read(p_notification_id uuid)`
- **migrations** adicionado (7): `20261130210000_dispatch_notification_queue`, `20261201091000_seed_feature_flags`, `20261201210000_revogar_public_do_get_industry_top_products`, `20261201220000_agenda_watchers_de_preco`, `20261201230000_pin_search_path_helpers_notificacao`, `20261201234000_fecha_bucket_personalizacao_secundario`, `20261202010000_fecha_bucket_qa_evidences`
- **policies (RLS)** adicionado (6): `storage.objects.Authenticated read personalization secondary`, `storage.objects.Authenticated upload personalization secondary`, `storage.objects.Owner manages personalization secondary`, `storage.objects.Supervisor reads qa evidences`, `storage.objects.Supervisor removes qa evidences`, `storage.objects.Supervisor uploads qa evidences`
- **policies (RLS)** removido (4): `storage.objects.Admins can upload QA evidences`, `storage.objects.Anyone can view QA evidences`, `storage.objects.Authenticated Upload Secondary`, `storage.objects.Public Access Secondary`
- **storage buckets** alterado (2): `personalization-images-secondary`, `qa-evidences`

## 2026-12-01 21:21 UTC

- **functions** alterado (1): `public.notify_hardening_regression()`
- **migrations** adicionado (2): `20261201125000_remover_credenciais_do_realtime`, `20261201126000_revogar_leitura_do_valor_do_segredo`
- **realtime** removido (1): `supabase_realtime:public.integration_credentials`
- **tabelas** alterado (1): `public.integration_credentials`

## 2026-12-01 19:20 UTC

- **functions** alterado (1): `public.notify_hardening_regression()`

## 2026-12-01 13:24 UTC

- **cron jobs** adicionado (1): `41:scheduled-reports-worker`
- **cron jobs** removido (1): `36:scheduled-reports-worker`
- **functions** adicionado (2): `public.enqueue_notification_push(_user_id uuid, _title text, _message text, _type text, _category text, _action_url text, _metadata jsonb)`, `public.trg_workspace_notification_push()`
- **functions** alterado (2): `public.dispatch_scheduled_reports()`, `public.get_industry_top_products(_company_ids text[], _days integer, _limit integer)`
- **lints** adicionado (1): `rpc_anon_executable:public.get_industry_top_products(_company_ids text[], _days integer, _limit integer)`
- **migrations** adicionado (7): `20261122180000_schedule_scheduled_reports_worker`, `20261122210000_allow_worker_deactivate_revoked_report`, `20261127120000_limit_increase_requests_escopo_por_pa`, `20261127223000_cleanup_old_notifications_drop_before_create`, `20261129120000_push_real_para_notificacoes_de_negocio`, `20261130120000_adm40_industry_trend_window`, `20261130140000_fe013_avatar_proprio`
- **policies (RLS)** adicionado (1): `storage.objects.avatars_own_write`
- **policies (RLS)** alterado (2): `public.limit_increase_requests.PA Managers can insert limit requests`, `public.limit_increase_requests.Users can view their own PA limit requests`
- **triggers** adicionado (1): `public.workspace_notifications.trg_workspace_notification_push`

## 2026-12-01 03:28 UTC

- **lints** adicionado (2): `policy_auth_fn_not_wrapped:public.admin_audit_log_y2027_m03.Admins can insert audit logs`, `policy_auth_fn_not_wrapped:public.admin_audit_log_y2027_m03.Admins can view audit logs`
- **policies (RLS)** alterado (2): `public.admin_audit_log_y2027_m03.Admins can insert audit logs`, `public.admin_audit_log_y2027_m03.Admins can view audit logs`

## 2026-11-29 15:15 UTC

- **realtime** adicionado (4): `supabase_realtime_messages_publication:realtime.messages_2026_11_29`, `supabase_realtime_messages_publication:realtime.messages_2026_11_30`, `supabase_realtime_messages_publication:realtime.messages_2026_12_01`, `supabase_realtime_messages_publication:realtime.messages_2026_12_02`
- **realtime** removido (4): `supabase_realtime_messages_publication:realtime.messages_2026_11_22`, `supabase_realtime_messages_publication:realtime.messages_2026_11_23`, `supabase_realtime_messages_publication:realtime.messages_2026_11_24`, `supabase_realtime_messages_publication:realtime.messages_2026_11_25`

## 2026-11-28 16:17 UTC

- **functions** alterado (1): `public.monitor_sicoob_approval_worker()`

## 2026-11-27 23:15 UTC

- **functions** alterado (1): `public.cleanup_old_notifications()`
- **lints** removido (2): `rpc_anon_executable:public.cleanup_old_notifications()`, `secdef_mutable_search_path:public.cleanup_old_notifications()`

## 2026-11-27 22:16 UTC

- **cron jobs** adicionado (1): `39:connections-health-check`
- **cron jobs** removido (1): `35:connections-health-check`
- **functions** alterado (3): `public.cleanup_old_notifications()`, `public.dispatch_sicoob_connections_health_check()`, `public.get_connections_hub_operational_evidence()`
- **lints** adicionado (2): `rpc_anon_executable:public.cleanup_old_notifications()`, `secdef_mutable_search_path:public.cleanup_old_notifications()`
- **policies (RLS)** alterado (1): `storage.objects.proposals_quote_scope_delete`

## 2026-11-27 21:15 UTC

- **colunas** adicionado (3): `public.sicoob_orders.sla_closed_at`, `public.sicoob_orders.sla_closed_outcome`, `public.sicoob_orders.sla_closed_status`
- **colunas** alterado (1): `public.limit_increase_requests.requested_by`
- **constraints** adicionado (1): `public.sicoob_orders.sicoob_orders_sla_closed_outcome_check`
- **cron jobs** adicionado (1): `38:sicoob-refresh-order-sla`
- **functions** adicionado (14): `public._cooperativa_verba_distribuida(p_cooperativa_id uuid, p_ano integer, p_mes integer)`, `public._pode_ver_verba_da_cooperativa(p_cooperativa_id uuid)`, `public._trava_competencia_da_cooperativa(p_cooperativa_id uuid, p_ano integer, p_mes integer)`, `public._trava_pa_da_verba(p_pa_id uuid)`, `public.can_decide_limit_increase(p_request_id uuid)`, `public.close_sicoob_order_sla()`, `public.cooperativa_verba_distribuida(p_cooperativa_id uuid, p_ano integer, p_mes integer)`, `public.decide_limit_increase_request(p_request_id uuid, p_approve boolean, p_reason text)`, `public.refresh_sicoob_order_sla_status()`, `public.salvar_verba_pa(p_pa_id uuid, p_ano integer, p_mes integer, p_verba_total numeric, p_limite_alcada numeric, p_observacoes text, p_budget_id uuid)`, `public.set_sicoob_order_sla_deadline()`, `public.tg_cooperativa_budget_not_below_distributed()`, `public.tg_pa_budget_respects_cooperativa_ceiling()`, `public.tg_pa_transfer_respects_cooperativa_ceiling()`
- **functions** alterado (5): `public.check_order_sla()`, `public.current_user_cooperativa_id()`, `public.has_role(_user_id uuid, _role app_role)`, `public.is_admin(_user_id uuid)`, `public.send_notification(p_user_id uuid, p_title text, p_message text, p_type text, p_category text, p_action_url text, p_metadata jsonb)`
- **migrations** adicionado (6): `20261126120000_sicoob_order_sla_lifecycle`, `20261126121000_limit_increase_decision`, `20261126130000_fix_sicoob_budget_audit_consuming_statuses`, `20261126140000_grant_admin_write_sicoob_centrais`, `20261126160000_sicoob_escopo_gerente_papeis_reais`, `20261126170000_cooperativa_budget_ceiling`
- **policies (RLS)** adicionado (5): `public.limit_increase_requests.limit_increase_requests_scope_insert`, `public.limit_increase_requests.limit_increase_requests_scope_select`, `public.sicoob_centrais.sicoob_centrais_admin_delete`, `public.sicoob_centrais.sicoob_centrais_admin_insert`, `public.sicoob_centrais.sicoob_centrais_admin_update`
- **policies (RLS)** alterado (2): `public.limit_increase_requests.PA Managers can insert limit requests`, `public.limit_increase_requests.Users can view their own PA limit requests`
- **triggers** adicionado (5): `public.cooperativa_budgets.trg_cooperativa_budget_not_below_distributed`, `public.pa_budgets.trg_pa_budget_respects_cooperativa_ceiling`, `public.postos_atendimento.trg_pa_transfer_respects_cooperativa_ceiling`, `public.sicoob_orders.close_sicoob_order_sla`, `public.sicoob_orders.set_sicoob_order_sla_deadline`
- **views** alterado (1): `public.sicoob_budget_audit`

## 2026-11-27 20:17 UTC

- **functions** alterado (1): `public.monitor_sicoob_approval_worker()`
- **migrations** adicionado (3): `20261127150000_approval_worker_health_ignores_empty_timeouts`, `20261127153000_fix_approval_dispatch_response_skew`, `20261127190000_prune_cron_job_run_details`
- **tabelas** alterado (1): `public.sicoob_approval_worker_dispatches`

## 2026-11-27 19:13 UTC

- **cron jobs** adicionado (1): `37:prune-cron-job-run-details`

## 2026-11-27 18:19 UTC

- **functions** alterado (1): `public.monitor_sicoob_approval_worker()`

## 2026-11-27 15:17 UTC

- **functions** alterado (1): `public.pa_budget_reconcile(p_pa_id uuid, p_ano integer, p_mes integer)`

## 2026-11-27 13:17 UTC

- **functions** alterado (2): `public.audit_security_definer_acl()`, `public.check_security_health()`

## 2026-11-27 09:18 UTC

- **functions** alterado (5): `public.current_user_cooperativa_id()`, `public.current_user_pa_id()`, `public.has_role(_user_id uuid, _role app_role)`, `public.is_admin(_user_id uuid)`, `public.user_can_access_pa(p_pa_id uuid)`

## 2026-11-27 07:18 UTC

- **cron jobs** adicionado (1): `36:scheduled-reports-worker`
- **functions** adicionado (3): `public.dispatch_scheduled_reports()`, `public.sicoob_pa_notification_settings_set(p_pa_id uuid, p_channel text, p_webhook_url text, p_recipient_email text, p_is_active boolean)`, `public.sicoob_pa_slack_webhook(p_pa_id uuid)`
- **functions** alterado (2): `public.is_supervisor_or_above(_user_id uuid)`, `public.validate_scheduled_report_email()`
- **policies (RLS)** adicionado (3): `public.order_audit_events.sicoob_order_audit_events_escopo_gerencial`, `public.pa_notification_settings.Admins can manage notification settings`, `public.pa_notification_settings.sicoob_pa_notification_settings_escopo_gerencial`
- **policies (RLS)** alterado (3): `public.limit_increase_requests.PA Managers can insert limit requests`, `public.limit_increase_requests.Users can view their own PA limit requests`, `public.order_comments.order_comments_select_scoped`

## 2026-11-27 06:27 UTC

- **functions** alterado (12): `public.can_view_all_sales(_user_id uuid)`, `public.check_order_sla()`, `public.current_user_cooperativa_id()`, `public.current_user_pa_id()`, `public.get_user_org_ids(_user_id uuid)`, `public.has_role(_user_id uuid, _role app_role)`, `public.is_admin(_user_id uuid)`, `public.is_gerente_pa(_user_id uuid)`, `public.is_gestor_compras(_user_id uuid)`, `public.is_supervisor_or_above(_user_id uuid)`, `public.send_notification(p_user_id uuid, p_title text, p_message text, p_type text, p_category text, p_action_url text, p_metadata jsonb)`, `public.user_can_access_pa(p_pa_id uuid)`

## 2026-11-26 10:18 UTC

- **functions** alterado (2): `public.cleanup_old_notifications()`, `public.is_dnd_active(p_user_id uuid)`
- **lints** removido (4): `policy_auth_fn_not_wrapped:public.push_subscriptions.Users can manage own subscriptions`, `rpc_anon_executable:public.cleanup_old_notifications()`, `rpc_anon_executable:public.is_dnd_active(p_user_id uuid)`, `secdef_mutable_search_path:public.cleanup_old_notifications()`
- **migrations** adicionado (4): `20261125100000_notification_functions_contract`, `20261125133000_harden_push_subscriptions_initplan`, `20261125193000_revoke_execute_legacy_notification_helpers`, `20261125230000_wrap_auth_calls_in_public_policies`
- **policies (RLS)** alterado (1): `public.push_subscriptions.Users can manage own subscriptions`

## 2026-11-26 00:38 UTC

- **functions** alterado (4): `public.audit_security_definer_acl()`, `public.cleanup_old_notifications()`, `public.is_dnd_active()`, `public.is_dnd_active(p_user_id uuid)`

## 2026-11-25 13:19 UTC

- **functions** alterado (1): `public.cleanup_old_notifications()`

## 2026-11-25 11:18 UTC

- **colunas** adicionado (10): `public.push_subscriptions.auth`, `public.push_subscriptions.created_at`, `public.push_subscriptions.device_type`, `public.push_subscriptions.endpoint`, `public.push_subscriptions.id`, `public.push_subscriptions.is_active`, `public.push_subscriptions.last_used_at`, `public.push_subscriptions.p256dh`, `public.push_subscriptions.user_agent`, `public.push_subscriptions.user_id`
- **constraints** adicionado (3): `public.push_subscriptions.push_subscriptions_pkey`, `public.push_subscriptions.push_subscriptions_user_id_fkey`, `public.push_subscriptions.unique_subscription`
- **functions** adicionado (1): `public.is_dnd_active(p_user_id uuid)`
- **functions** alterado (4): `public.cleanup_old_notifications()`, `public.get_unread_count()`, `public.mark_all_notifications_read()`, `public.mark_notification_read(p_notification_id uuid)`
- **indexes** adicionado (4): `public.idx_push_subscriptions_active`, `public.idx_push_subscriptions_user`, `public.push_subscriptions_pkey`, `public.unique_subscription`
- **lints** adicionado (8): `policy_auth_fn_not_wrapped:public.push_subscriptions.Users can manage own subscriptions`, `rpc_anon_executable:public.cleanup_old_notifications()`, `rpc_anon_executable:public.is_dnd_active(p_user_id uuid)`, `secdef_mutable_search_path:public.cleanup_old_notifications()`, `secdef_mutable_search_path:public.get_unread_count()`, `secdef_mutable_search_path:public.is_dnd_active(p_user_id uuid)`, `secdef_mutable_search_path:public.mark_all_notifications_read()`, `secdef_mutable_search_path:public.mark_notification_read(p_notification_id uuid)`
- **migrations** adicionado (3): `000_notification_functions_replay_guard`, `004_notification_functions`, `005_push_subscriptions`
- **policies (RLS)** adicionado (1): `public.push_subscriptions.Users can manage own subscriptions`
- **tabelas** adicionado (1): `public.push_subscriptions`

## 2026-11-25 00:38 UTC

- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_28`
- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_21`

## 2026-11-24 18:19 UTC

- **functions** alterado (8): `public.audit_security_definer_acl()`, `public.tg_pa_budget_entries_competencia_aberta()`, `public.tg_pa_budget_entries_immutable()`, `public.tg_recalc_pa_budget_states()`, `public.tg_set_order_cost_center()`, `public.tg_sicoob_order_budget_after_insert()`, `public.tg_sync_pa_budget_planejada()`, `public.tg_validate_order_allocations()`
- **migrations** adicionado (1): `20261124142500_revoke_execute_pa_budget_triggers`

## 2026-11-24 00:34 UTC

- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_27`
- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_20`

## 2026-11-23 22:16 UTC

- **colunas** adicionado (34): `public.cost_centers.ativo`, `public.cost_centers.codigo`, `public.cost_centers.cooperativa_id`, `public.cost_centers.created_at`, `public.cost_centers.id`, `public.cost_centers.nome`, `public.cost_centers.observacoes`, `public.cost_centers.updated_at`, `public.pa_budget_allocations.cost_center_id`, `public.pa_budget_allocations.created_at`, `public.pa_budget_allocations.id`, `public.pa_budget_allocations.order_id`, `public.pa_budget_allocations.percentual`, `public.pa_budget_allocations.valor`, `public.pa_budget_entries.actor_id`, `public.pa_budget_entries.competencia_ano`, `public.pa_budget_entries.competencia_mes`, `public.pa_budget_entries.cost_center_id`, `public.pa_budget_entries.created_at`, `public.pa_budget_entries.estado`, `public.pa_budget_entries.id`, `public.pa_budget_entries.motivo`, `public.pa_budget_entries.order_id`, `public.pa_budget_entries.pa_budget_id`, `public.pa_budget_entries.pa_id`, `public.pa_budget_entries.tipo`, `public.pa_budget_entries.valor`, `public.pa_budgets.cost_center_id`, `public.pa_budgets.fechada_em`, `public.pa_budgets.fechada_por`, `public.pa_budgets.verba_comprometida`, `public.pa_budgets.verba_planejada`, `public.pa_budgets.verba_reservada`, `public.sicoob_orders.cost_center_id`
- **constraints** adicionado (24): `public.cost_centers.cost_centers_codigo_nao_vazio`, `public.cost_centers.cost_centers_coop_codigo_uk`, `public.cost_centers.cost_centers_cooperativa_id_fkey`, `public.cost_centers.cost_centers_pkey`, `public.pa_budget_allocations.pa_budget_allocations_cost_center_id_fkey`, `public.pa_budget_allocations.pa_budget_allocations_order_cc_uk`, `public.pa_budget_allocations.pa_budget_allocations_order_id_fkey`, `public.pa_budget_allocations.pa_budget_allocations_percentual_check`, `public.pa_budget_allocations.pa_budget_allocations_pkey`, `public.pa_budget_allocations.pa_budget_allocations_valor_check`, `public.pa_budget_entries.pa_budget_entries_actor_id_fkey`, `public.pa_budget_entries.pa_budget_entries_competencia_valida`, `public.pa_budget_entries.pa_budget_entries_cost_center_id_fkey`, `public.pa_budget_entries.pa_budget_entries_estado_valido`, `public.pa_budget_entries.pa_budget_entries_order_id_fkey`, `public.pa_budget_entries.pa_budget_entries_pa_budget_id_fkey`, `public.pa_budget_entries.pa_budget_entries_pa_id_fkey`, `public.pa_budget_entries.pa_budget_entries_pkey`, `public.pa_budget_entries.pa_budget_entries_tipo_valido`, `public.pa_budget_entries.pa_budget_entries_valor_nao_zero`, `public.pa_budgets.pa_budgets_cost_center_id_fkey`, `public.pa_budgets.pa_budgets_estados_nao_negativos`, `public.pa_budgets.pa_budgets_fechada_por_fkey`, `public.sicoob_orders.sicoob_orders_cost_center_id_fkey`
- **functions** adicionado (21): `public.notify_singular_quote_decision()`, `public.pa_budget_allocation_write_ok(p_order_id uuid)`, `public.pa_budget_apply_state(p_order_id uuid, p_total numeric, p_cost_center_id uuid, p_para_estado text, p_motivo text, p_pa_id uuid, p_created_at timestamp with time zone)`, `public.pa_budget_close_competence(p_pa_id uuid, p_ano integer, p_mes integer, p_fechar boolean)`, `public.pa_budget_entry_scope_ok(p_budget_id uuid, p_pa_id uuid, p_ano integer, p_mes integer)`, `public.pa_budget_estado_do_status(p_status text)`, `public.pa_budget_id_for_order(p_order_id uuid)`, `public.pa_budget_move_order(p_order_id uuid, p_para_estado text, p_motivo text)`, `public.pa_budget_reconcile(p_pa_id uuid, p_ano integer, p_mes integer)`, `public.pa_budget_replace_allocations(p_order_id uuid, p_rows jsonb)`, `public.pa_budget_validate_allocations(p_order_id uuid, p_total numeric, p_status text, p_estrito boolean)`, `public.tg_pa_budget_entries_competencia_aberta()`, `public.tg_pa_budget_entries_immutable()`, `public.tg_recalc_pa_budget_states()`, `public.tg_set_order_cost_center()`, `public.tg_sicoob_order_budget_after_insert()`, `public.tg_sync_pa_budget_planejada()`, `public.tg_validate_order_allocations()`, `public.user_can_access_cooperativa(p_cooperativa_id uuid)`, `public.user_can_access_pa(p_pa_id uuid)`, `public.user_is_comprador_singular(p_user_id uuid)`
- **functions** alterado (6): `public.current_user_cooperativa_id()`, `public.current_user_pa_id()`, `public.is_admin(_user_id uuid)`, `public.is_gestor_compras(_user_id uuid)`, `public.sicoob_current_actor_can_read_order(p_order_id uuid)`, `public.validate_sicoob_order_budget()`
- **indexes** adicionado (13): `public.cost_centers_coop_codigo_uk`, `public.cost_centers_pkey`, `public.idx_cost_centers_coop`, `public.idx_pa_budgets_cost_center`, `public.idx_pba_cost_center`, `public.idx_pba_order`, `public.idx_pbe_budget`, `public.idx_pbe_competencia`, `public.idx_pbe_estado`, `public.idx_pbe_order`, `public.pa_budget_allocations_order_cc_uk`, `public.pa_budget_allocations_pkey`, `public.pa_budget_entries_pkey`
- **lints** adicionado (5): `fk_without_index:public.pa_budget_entries.pa_budget_entries_actor_id_fkey`, `fk_without_index:public.pa_budget_entries.pa_budget_entries_cost_center_id_fkey`, `fk_without_index:public.pa_budget_entries.pa_budget_entries_pa_id_fkey`, `fk_without_index:public.pa_budgets.pa_budgets_fechada_por_fkey`, `fk_without_index:public.sicoob_orders.sicoob_orders_cost_center_id_fkey`
- **migrations** adicionado (2): `20261122120000_pa_budget_full_lifecycle`, `20261123090000_notify_singular_quote_decision`
- **policies (RLS)** adicionado (8): `public.cost_centers.cost_centers_select`, `public.cost_centers.cost_centers_write`, `public.pa_budget_allocations.pa_budget_allocations_delete`, `public.pa_budget_allocations.pa_budget_allocations_insert`, `public.pa_budget_allocations.pa_budget_allocations_select`, `public.pa_budget_allocations.pa_budget_allocations_update`, `public.pa_budget_entries.pa_budget_entries_insert`, `public.pa_budget_entries.pa_budget_entries_select`
- **tabelas** adicionado (3): `public.cost_centers`, `public.pa_budget_allocations`, `public.pa_budget_entries`
- **triggers** adicionado (8): `public.pa_budget_allocations.trg_validate_order_allocations`, `public.pa_budget_entries.trg_pa_budget_entries_competencia`, `public.pa_budget_entries.trg_pa_budget_entries_imutavel`, `public.pa_budget_entries.trg_recalc_pa_budget_states`, `public.pa_budgets.trg_sync_pa_budget_planejada`, `public.quotes.trg_notify_singular_quote_decision`, `public.sicoob_orders.trg_set_order_cost_center`, `public.sicoob_orders.trg_validate_sicoob_order_budget_ins`

## 2026-11-23 21:15 UTC

- **functions** alterado (1): `public.check_rate_limit(_identifier text, _endpoint text, _max_requests integer, _window_seconds integer, _block_duration_seconds integer)`

## 2026-11-23 11:18 UTC

- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_26`
- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_19`

## 2026-11-22 20:16 UTC

- **functions** alterado (1): `public.validate_scheduled_report_email()`

## 2026-11-22 15:14 UTC

- **realtime** removido (3): `supabase_realtime_messages_publication:realtime.messages_2026_11_16`, `supabase_realtime_messages_publication:realtime.messages_2026_11_17`, `supabase_realtime_messages_publication:realtime.messages_2026_11_18`

## 2026-11-22 12:21 UTC

- **realtime** adicionado (3): `supabase_realtime_messages_publication:realtime.messages_2026_11_23`, `supabase_realtime_messages_publication:realtime.messages_2026_11_24`, `supabase_realtime_messages_publication:realtime.messages_2026_11_25`

## 2026-11-19 22:16 UTC

- **lints** removido (2): `rls_no_policies:public._backup_custom_kits_pinned_20261118`, `rls_no_policies:public.webhook_retry_claims`
- **migrations** adicionado (1): `20261119140000_fix_compliance_rls_scan`
- **policies (RLS)** adicionado (2): `public._backup_custom_kits_pinned_20261118.deny_non_service_role`, `public.webhook_retry_claims.deny_non_service_role`

## 2026-11-19 18:20 UTC

- **functions** alterado (1): `public.audit_empty_rls_policies()`

## 2026-11-19 16:18 UTC

- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_15`

## 2026-11-19 15:17 UTC

- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_22`

## 2026-11-19 03:19 UTC

- **functions** alterado (1): `public.register_quote_price_attestation(p_actor_id uuid, p_quote_id uuid, p_expected_row_version integer, p_quote jsonb, p_items jsonb, p_history jsonb)`

## 2026-11-19 01:13 UTC

- **colunas** adicionado (9): `private.quote_price_attestations.actor_id`, `private.quote_price_attestations.consumed_at`, `private.quote_price_attestations.consumed_transaction_id`, `private.quote_price_attestations.created_at`, `private.quote_price_attestations.expected_row_version`, `private.quote_price_attestations.expires_at`, `private.quote_price_attestations.id`, `private.quote_price_attestations.payload_hash`, `private.quote_price_attestations.quote_id`
- **constraints** adicionado (4): `private.quote_price_attestations.quote_price_attestations_consumption_check`, `private.quote_price_attestations.quote_price_attestations_payload_hash_check`, `private.quote_price_attestations.quote_price_attestations_pkey`, `private.quote_price_attestations.quote_price_attestations_version_check`
- **functions** adicionado (7): `private.quote_price_payload_hash(p_quote jsonb, p_items jsonb, p_history jsonb)`, `public.consume_quote_price_attestation(p_attestation_id uuid, p_actor_id uuid, p_quote_id uuid, p_expected_row_version integer, p_quote jsonb, p_items jsonb, p_history jsonb)`, `public.get_quote_save_idempotent_replay(p_idempotency_key uuid, p_quote jsonb, p_items jsonb, p_history jsonb)`, `public.guard_quote_price_attestation()`, `public.register_quote_price_attestation(p_actor_id uuid, p_quote_id uuid, p_expected_row_version integer, p_quote jsonb, p_items jsonb, p_history jsonb)`, `public.save_quote_atomic_attested(p_quote jsonb, p_items jsonb, p_quote_id uuid, p_expected_row_version integer, p_history jsonb)`, `public.save_quote_atomic_idempotent_attested(p_quote jsonb, p_items jsonb, p_idempotency_key uuid, p_history jsonb)`
- **functions** alterado (2): `public.save_quote_atomic(p_quote jsonb, p_items jsonb, p_quote_id uuid, p_expected_row_version integer, p_history jsonb)`, `public.save_quote_atomic_idempotent(p_quote jsonb, p_items jsonb, p_idempotency_key uuid, p_history jsonb)`
- **indexes** adicionado (2): `private.quote_price_attestations_expiration_idx`, `private.quote_price_attestations_pkey`
- **migrations** adicionado (1): `20261117092000_quote_price_attestation_gate`
- **tabelas** adicionado (1): `private.quote_price_attestations`
- **triggers** adicionado (3): `public.quote_item_personalizations.zzz_guard_quote_personalization_price_attestation`, `public.quote_items.zzz_guard_quote_item_price_attestation`, `public.quotes.zzz_guard_quote_price_attestation`

## 2026-11-18 23:15 UTC

- **functions** alterado (2): `public.save_quote_atomic(p_quote jsonb, p_items jsonb, p_quote_id uuid, p_expected_row_version integer, p_history jsonb)`, `public.save_quote_atomic_idempotent(p_quote jsonb, p_items jsonb, p_idempotency_key uuid, p_history jsonb)`

## 2026-11-18 18:19 UTC

- **functions** adicionado (1): `public.connections_auto_test_interval_from_schedule(p_schedule text)`
- **functions** alterado (1): `public.get_connections_auto_test_interval()`
- **migrations** adicionado (1): `20261118150000_fix_connections_auto_test_interval_hourly`

## 2026-11-18 16:17 UTC

- Snapshot inicial.

