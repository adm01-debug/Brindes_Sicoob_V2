# Dicionário de dados (gerado do schema)

> **Arquivo gerado.** Não edite à mão: rode `node scripts/docs/gerar-dicionario-de-dados.mjs`.
> Fonte: `supabase/schema-baseline.sql` (schema-only, extraído do banco oficial por
> `scripts/db/dump-schema-baseline.mjs`). A CI reprova se este arquivo ficar defasado.

**Tabelas em `public`:** 268 · **Policies de RLS:** 678 · **Tabelas com RLS:** 268

## Convenções

- Toda tabela tem `id UUID PK DEFAULT gen_random_uuid()`; a maioria tem `created_at`/`updated_at`.
- `user_id UUID` referencia `auth.users` (sem FK declarada).
- Tabelas com `version INTEGER` usam locking otimista (trigger `increment_row_version`).

## Índice de tabelas

| Tabela | Colunas | Policies |
|--------|---------|----------|
| [`_backup_custom_kits_pinned_20261118`](#_backup_custom_kits_pinned_20261118) | 6 | 1 |
| [`access_blocked_log`](#access_blocked_log) | 10 | 2 |
| [`access_security_settings`](#access_security_settings) | 8 | 1 |
| [`admin_audit_log`](#admin_audit_log) | 18 | 2 |
| [`admin_audit_log_default`](#admin_audit_log_default) | 18 | 2 |
| [`admin_audit_log_y2024`](#admin_audit_log_y2024) | 18 | 2 |
| [`admin_audit_log_y2025`](#admin_audit_log_y2025) | 18 | 2 |
| [`admin_audit_log_y2026_m01`](#admin_audit_log_y2026_m01) | 18 | 2 |
| [`admin_audit_log_y2026_m02`](#admin_audit_log_y2026_m02) | 18 | 2 |
| [`admin_audit_log_y2026_m03`](#admin_audit_log_y2026_m03) | 18 | 2 |
| [`admin_audit_log_y2026_m04`](#admin_audit_log_y2026_m04) | 18 | 2 |
| [`admin_audit_log_y2026_m05`](#admin_audit_log_y2026_m05) | 18 | 2 |
| [`admin_audit_log_y2026_m06`](#admin_audit_log_y2026_m06) | 18 | 2 |
| [`admin_audit_log_y2026_m07`](#admin_audit_log_y2026_m07) | 18 | 2 |
| [`admin_audit_log_y2026_m08`](#admin_audit_log_y2026_m08) | 18 | 2 |
| [`admin_audit_log_y2026_m09`](#admin_audit_log_y2026_m09) | 18 | 2 |
| [`admin_audit_log_y2026_m10`](#admin_audit_log_y2026_m10) | 18 | 2 |
| [`admin_audit_log_y2026_m11`](#admin_audit_log_y2026_m11) | 18 | 2 |
| [`admin_audit_log_y2026_m12`](#admin_audit_log_y2026_m12) | 18 | 2 |
| [`admin_audit_log_y2027_m01`](#admin_audit_log_y2027_m01) | 18 | 2 |
| [`admin_audit_log_y2027_m02`](#admin_audit_log_y2027_m02) | 18 | 2 |
| [`admin_audit_log_y2027_m03`](#admin_audit_log_y2027_m03) | 18 | 2 |
| [`admin_config_audit`](#admin_config_audit) | 7 | 1 |
| [`admin_settings`](#admin_settings) | 6 | 3 |
| [`ai_insights_cache`](#ai_insights_cache) | 11 | 4 |
| [`ai_usage_events`](#ai_usage_events) | 6 | 2 |
| [`ai_usage_logs`](#ai_usage_logs) | 13 | 3 |
| [`ai_usage_quotas`](#ai_usage_quotas) | 6 | 4 |
| [`ai_workflows`](#ai_workflows) | 11 | 4 |
| [`art_file_attachments`](#art_file_attachments) | 20 | 4 |
| [`audit_evidence`](#audit_evidence) | 13 | 2 |
| [`audit_log`](#audit_log) | 10 | 2 |
| [`bitrix_clients`](#bitrix_clients) | 16 | 1 |
| [`bitrix_deals`](#bitrix_deals) | 11 | 1 |
| [`bitrix_sync_logs`](#bitrix_sync_logs) | 8 | 1 |
| [`blog_posts`](#blog_posts) | 12 | 4 |
| [`bot_detection_log`](#bot_detection_log) | 9 | 2 |
| [`campaigns`](#campaigns) | 9 | 1 |
| [`cart_items`](#cart_items) | 12 | 1 |
| [`cart_templates`](#cart_templates) | 7 | 1 |
| [`catalog_marketing_terms`](#catalog_marketing_terms) | 11 | 4 |
| [`catalog_product_marketing`](#catalog_product_marketing) | 4 | 3 |
| [`category_icons`](#category_icons) | 7 | 4 |
| [`city_whitelist`](#city_whitelist) | 8 | 1 |
| [`cms_banners`](#cms_banners) | 10 | 5 |
| [`cms_config`](#cms_config) | 4 | 4 |
| [`cms_sections`](#cms_sections) | 8 | 5 |
| [`collection_item_reactions`](#collection_item_reactions) | 8 | 2 |
| [`collection_items`](#collection_items) | 10 | 4 |
| [`collection_items_trash`](#collection_items_trash) | 13 | 3 |
| [`collections`](#collections) | 14 | 4 |
| [`comparison_reactions`](#comparison_reactions) | 8 | 2 |
| [`component_media`](#component_media) | 10 | 4 |
| [`connection_test_history`](#connection_test_history) | 21 | 3 |
| [`cooperativa_budgets`](#cooperativa_budgets) | 9 | 9 |
| [`cooperativas`](#cooperativas) | 15 | 4 |
| [`cooperativas_parceiras`](#cooperativas_parceiras) | 9 | 1 |
| [`cost_centers`](#cost_centers) | 8 | 2 |
| [`coupon_redemptions`](#coupon_redemptions) | 10 | 2 |
| [`coupons`](#coupons) | 13 | 1 |
| [`custom_kits`](#custom_kits) | 23 | 4 |
| [`device_login_notifications`](#device_login_notifications) | 9 | 1 |
| [`discount_approval_requests`](#discount_approval_requests) | 15 | 1 |
| [`e2e_cleanup_audit`](#e2e_cleanup_audit) | 16 | 1 |
| [`e2e_cleanup_rate_limit`](#e2e_cleanup_rate_limit) | 4 | 8 |
| [`entity_versions`](#entity_versions) | 8 | 2 |
| [`espelho_colaboradores`](#espelho_colaboradores) | 13 | 1 |
| [`espelho_fornecedores`](#espelho_fornecedores) | 28 | 1 |
| [`espelho_transportadoras`](#espelho_transportadoras) | 24 | 1 |
| [`expert_conversations`](#expert_conversations) | 6 | 1 |
| [`expert_messages`](#expert_messages) | 5 | 1 |
| [`export_audit_log`](#export_audit_log) | 9 | 1 |
| [`export_jobs`](#export_jobs) | 14 | 2 |
| [`external_connections`](#external_connections) | 15 | 1 |
| [`external_connections_sync_log`](#external_connections_sync_log) | 13 | 1 |
| [`favorite_item_reactions`](#favorite_item_reactions) | 8 | 2 |
| [`favorite_items`](#favorite_items) | 10 | 4 |
| [`favorite_items_trash`](#favorite_items_trash) | 11 | 1 |
| [`favorite_lists`](#favorite_lists) | 14 | 4 |
| [`file_scan_logs`](#file_scan_logs) | 8 | 1 |
| [`follow_up_reminders`](#follow_up_reminders) | 12 | 1 |
| [`generated_mockups`](#generated_mockups) | 20 | 1 |
| [`hardening_health_snapshots`](#hardening_health_snapshots) | 7 | 1 |
| [`health_probe_runs`](#health_probe_runs) | 7 | 1 |
| [`inbound_webhook_endpoints`](#inbound_webhook_endpoints) | 14 | 1 |
| [`inbound_webhook_events`](#inbound_webhook_events) | 16 | 2 |
| [`industry_recommendation_products`](#industry_recommendation_products) | 8 | 2 |
| [`industry_recommendations`](#industry_recommendations) | 10 | 2 |
| [`integration_credentials`](#integration_credentials) | 9 | 4 |
| [`ip_access_control`](#ip_access_control) | 8 | 2 |
| [`ip_whitelist`](#ip_whitelist) | 7 | 1 |
| [`kit_collaborators`](#kit_collaborators) | 8 | 4 |
| [`kit_comments`](#kit_comments) | 9 | 4 |
| [`kit_share_tokens`](#kit_share_tokens) | 13 | 1 |
| [`kit_templates`](#kit_templates) | 18 | 4 |
| [`kit_variants`](#kit_variants) | 11 | 4 |
| [`limit_increase_requests`](#limit_increase_requests) | 11 | 4 |
| [`login_attempts`](#login_attempts) | 8 | 3 |
| [`magic_up_brand_kits`](#magic_up_brand_kits) | 15 | 4 |
| [`magic_up_campaigns`](#magic_up_campaigns) | 15 | 4 |
| [`magic_up_comments`](#magic_up_comments) | 7 | 4 |
| [`magic_up_generations`](#magic_up_generations) | 22 | 1 |
| [`magic_up_public_shares`](#magic_up_public_shares) | 12 | 4 |
| [`magic_up_reactions`](#magic_up_reactions) | 7 | 4 |
| [`manager_notification_config`](#manager_notification_config) | 6 | 1 |
| [`mcp_access_violations`](#mcp_access_violations) | 11 | 1 |
| [`mcp_api_keys`](#mcp_api_keys) | 13 | 4 |
| [`mcp_full_grantors`](#mcp_full_grantors) | 4 | 4 |
| [`mcp_key_auto_revocations`](#mcp_key_auto_revocations) | 7 | 1 |
| [`mockup_drafts`](#mockup_drafts) | 13 | 1 |
| [`mockup_prompt_configs`](#mockup_prompt_configs) | 10 | 1 |
| [`mockup_prompt_history`](#mockup_prompt_history) | 10 | 2 |
| [`mockup_templates`](#mockup_templates) | 14 | 4 |
| [`monthly_health_reports`](#monthly_health_reports) | 9 | 1 |
| [`newsletter_subscribers`](#newsletter_subscribers) | 7 | 5 |
| [`notification_channels`](#notification_channels) | 6 | 4 |
| [`notification_digests`](#notification_digests) | 9 | 1 |
| [`notification_logs`](#notification_logs) | 8 | 1 |
| [`notification_preferences`](#notification_preferences) | 11 | 1 |
| [`notification_templates`](#notification_templates) | 11 | 4 |
| [`notifications`](#notifications) | 25 | 4 |
| [`optimization_queue`](#optimization_queue) | 14 | 1 |
| [`optimization_queue_runs`](#optimization_queue_runs) | 8 | 1 |
| [`order_approval_history`](#order_approval_history) | 8 | 2 |
| [`order_audit_events`](#order_audit_events) | 13 | 5 |
| [`order_comments`](#order_comments) | 12 | 5 |
| [`order_consolidation_orders`](#order_consolidation_orders) | 4 | 1 |
| [`order_consolidations`](#order_consolidations) | 11 | 1 |
| [`order_duplicate_requests`](#order_duplicate_requests) | 6 | 1 |
| [`order_invoices`](#order_invoices) | 15 | 4 |
| [`order_items`](#order_items) | 10 | 4 |
| [`order_logistics`](#order_logistics) | 11 | 4 |
| [`order_logistics_tracking`](#order_logistics_tracking) | 15 | 5 |
| [`order_payments`](#order_payments) | 12 | 4 |
| [`order_pilot_approvals`](#order_pilot_approvals) | 14 | 5 |
| [`order_template_items`](#order_template_items) | 9 | 5 |
| [`order_templates`](#order_templates) | 11 | 5 |
| [`orders`](#orders) | 28 | 4 |
| [`organization_members`](#organization_members) | 8 | 4 |
| [`organizations`](#organizations) | 9 | 3 |
| [`outbound_webhooks`](#outbound_webhooks) | 17 | 1 |
| [`ownership_audit_reports`](#ownership_audit_reports) | 11 | 3 |
| [`ownership_repair_logs`](#ownership_repair_logs) | 13 | 1 |
| [`pa_budget_adjustments`](#pa_budget_adjustments) | 11 | 2 |
| [`pa_budget_allocations`](#pa_budget_allocations) | 6 | 4 |
| [`pa_budget_entries`](#pa_budget_entries) | 13 | 2 |
| [`pa_budgets`](#pa_budgets) | 16 | 9 |
| [`pa_category_thresholds`](#pa_category_thresholds) | 5 | 4 |
| [`pa_notification_settings`](#pa_notification_settings) | 7 | 6 |
| [`pa_singularidades`](#pa_singularidades) | 7 | 4 |
| [`password_reset_requests`](#password_reset_requests) | 8 | 4 |
| [`permissions`](#permissions) | 7 | 4 |
| [`personalization_simulations`](#personalization_simulations) | 12 | 4 |
| [`pontos_atendimento`](#pontos_atendimento) | 10 | 4 |
| [`portfolio_items`](#portfolio_items) | 11 | 4 |
| [`postos_atendimento`](#postos_atendimento) | 11 | 4 |
| [`pre_login_ip_checks`](#pre_login_ip_checks) | 6 | 1 |
| [`price_history`](#price_history) | 5 | 1 |
| [`product_categories`](#product_categories) | 11 | 5 |
| [`product_component_location_techniques`](#product_component_location_techniques) | 8 | 4 |
| [`product_component_locations`](#product_component_locations) | 14 | 4 |
| [`product_components`](#product_components) | 10 | 4 |
| [`product_group_components`](#product_group_components) | 8 | 4 |
| [`product_group_location_techniques`](#product_group_location_techniques) | 8 | 4 |
| [`product_group_locations`](#product_group_locations) | 10 | 4 |
| [`product_group_members`](#product_group_members) | 6 | 4 |
| [`product_groups`](#product_groups) | 8 | 4 |
| [`product_price_freshness_overrides`](#product_price_freshness_overrides) | 6 | 4 |
| [`product_sync_logs`](#product_sync_logs) | 12 | 2 |
| [`product_views`](#product_views) | 7 | 2 |
| [`profiles`](#profiles) | 20 | 3 |
| [`public_token_failures`](#public_token_failures) | 8 | 2 |
| [`push_subscriptions`](#push_subscriptions) | 10 | 1 |
| [`qa_block_monitor_runs`](#qa_block_monitor_runs) | 6 | 1 |
| [`qa_release_evidences`](#qa_release_evidences) | 8 | 4 |
| [`qa_releases`](#qa_releases) | 8 | 4 |
| [`qa_rls_audits`](#qa_rls_audits) | 8 | 1 |
| [`qa_run_steps`](#qa_run_steps) | 6 | 4 |
| [`qa_runs`](#qa_runs) | 9 | 2 |
| [`query_telemetry`](#query_telemetry) | 23 | 3 |
| [`quote_approval_evidence_keys`](#quote_approval_evidence_keys) | 5 | 1 |
| [`quote_approval_tokens`](#quote_approval_tokens) | 24 | 4 |
| [`quote_audit_logs`](#quote_audit_logs) | 8 | 1 |
| [`quote_comments`](#quote_comments) | 8 | 4 |
| [`quote_consolidations`](#quote_consolidations) | 7 | 1 |
| [`quote_history`](#quote_history) | 10 | 1 |
| [`quote_item_personalizations`](#quote_item_personalizations) | 17 | 4 |
| [`quote_items`](#quote_items) | 31 | 4 |
| [`quote_save_idempotency`](#quote_save_idempotency) | 5 | 2 |
| [`quote_templates`](#quote_templates) | 19 | 4 |
| [`quotes`](#quotes) | 64 | 4 |
| [`request_rate_limits`](#request_rate_limits) | 8 | 2 |
| [`rls_denial_log`](#rls_denial_log) | 16 | 4 |
| [`role_migration_batches`](#role_migration_batches) | 14 | 4 |
| [`role_migration_items`](#role_migration_items) | 12 | 4 |
| [`role_permissions`](#role_permissions) | 4 | 4 |
| [`sales_goals`](#sales_goals) | 15 | 4 |
| [`saved_filters`](#saved_filters) | 11 | 4 |
| [`saved_trends_views`](#saved_trends_views) | 6 | 1 |
| [`scheduled_exports`](#scheduled_exports) | 11 | 1 |
| [`scheduled_notifications`](#scheduled_notifications) | 16 | 1 |
| [`scheduled_reports`](#scheduled_reports) | 12 | 4 |
| [`search_analytics`](#search_analytics) | 8 | 2 |
| [`secret_rotation_log`](#secret_rotation_log) | 8 | 2 |
| [`seller_bitrix_map`](#seller_bitrix_map) | 6 | 4 |
| [`seller_cart_items`](#seller_cart_items) | 14 | 1 |
| [`seller_carts`](#seller_carts) | 10 | 1 |
| [`seller_discount_limits`](#seller_discount_limits) | 7 | 4 |
| [`sensitive_access_logs`](#sensitive_access_logs) | 7 | 1 |
| [`sicoob_approval_delegations`](#sicoob_approval_delegations) | 13 | 1 |
| [`sicoob_approval_deliveries`](#sicoob_approval_deliveries) | 20 | 1 |
| [`sicoob_approval_delivery_archive`](#sicoob_approval_delivery_archive) | 5 | 1 |
| [`sicoob_approval_policies`](#sicoob_approval_policies) | 10 | 1 |
| [`sicoob_approval_requests`](#sicoob_approval_requests) | 14 | 3 |
| [`sicoob_approval_worker_dispatches`](#sicoob_approval_worker_dispatches) | 7 | 1 |
| [`sicoob_brand_competences`](#sicoob_brand_competences) | 8 | 1 |
| [`sicoob_campaigns`](#sicoob_campaigns) | 16 | 2 |
| [`sicoob_centrais`](#sicoob_centrais) | 8 | 4 |
| [`sicoob_delivery_allocations`](#sicoob_delivery_allocations) | 8 | 1 |
| [`sicoob_delivery_destinations`](#sicoob_delivery_destinations) | 6 | 1 |
| [`sicoob_delivery_receipt_events`](#sicoob_delivery_receipt_events) | 9 | 1 |
| [`sicoob_document_registry`](#sicoob_document_registry) | 18 | 1 |
| [`sicoob_invitation_events`](#sicoob_invitation_events) | 8 | 1 |
| [`sicoob_invitations`](#sicoob_invitations) | 19 | 1 |
| [`sicoob_kit_quote_requests`](#sicoob_kit_quote_requests) | 6 | 1 |
| [`sicoob_manager_audit`](#sicoob_manager_audit) | 7 | 1 |
| [`sicoob_order_artwork_versions`](#sicoob_order_artwork_versions) | 16 | 1 |
| [`sicoob_order_comments`](#sicoob_order_comments) | 12 | 5 |
| [`sicoob_order_history`](#sicoob_order_history) | 7 | 2 |
| [`sicoob_order_incident_events`](#sicoob_order_incident_events) | 8 | 1 |
| [`sicoob_order_incidents`](#sicoob_order_incidents) | 17 | 1 |
| [`sicoob_order_invoices`](#sicoob_order_invoices) | 11 | 1 |
| [`sicoob_order_item_destinations`](#sicoob_order_item_destinations) | 11 | 1 |
| [`sicoob_order_item_logs`](#sicoob_order_item_logs) | 8 | 1 |
| [`sicoob_order_items`](#sicoob_order_items) | 18 | 1 |
| [`sicoob_order_payments`](#sicoob_order_payments) | 17 | 1 |
| [`sicoob_order_shipments`](#sicoob_order_shipments) | 13 | 1 |
| [`sicoob_orders`](#sicoob_orders) | 37 | 4 |
| [`sicoob_performance_reports`](#sicoob_performance_reports) | 8 | 1 |
| [`sicoob_quote_reorder_requests`](#sicoob_quote_reorder_requests) | 7 | 1 |
| [`sicoob_reorder_requests`](#sicoob_reorder_requests) | 7 | 1 |
| [`sicoob_rls_audit_logs`](#sicoob_rls_audit_logs) | 6 | 1 |
| [`sicoob_temas`](#sicoob_temas) | 5 | 1 |
| [`simulator_wizard_drafts`](#simulator_wizard_drafts) | 9 | 4 |
| [`sincronizacoes_execucoes`](#sincronizacoes_execucoes) | 10 | 1 |
| [`singulares`](#singulares) | 9 | 1 |
| [`step_up_audit_log`](#step_up_audit_log) | 11 | 1 |
| [`step_up_challenges`](#step_up_challenges) | 14 | 1 |
| [`step_up_tokens`](#step_up_tokens) | 10 | 1 |
| [`system_settings`](#system_settings) | 7 | 5 |
| [`telemetry_events`](#telemetry_events) | 9 | 2 |
| [`telemetry_logs`](#telemetry_logs) | 7 | 2 |
| [`test_suites_runs`](#test_suites_runs) | 5 | 1 |
| [`user_comparisons`](#user_comparisons) | 12 | 4 |
| [`user_known_devices`](#user_known_devices) | 13 | 1 |
| [`user_onboarding`](#user_onboarding) | 9 | 4 |
| [`user_passkeys`](#user_passkeys) | 9 | 2 |
| [`user_preferences`](#user_preferences) | 7 | 3 |
| [`user_roles`](#user_roles) | 3 | 4 |
| [`video_variant_links`](#video_variant_links) | 8 | 4 |
| [`voice_command_logs`](#voice_command_logs) | 9 | 2 |
| [`webauthn_challenges`](#webauthn_challenges) | 6 | 1 |
| [`webhook_configs`](#webhook_configs) | 19 | 4 |
| [`webhook_deliveries`](#webhook_deliveries) | 11 | 2 |
| [`webhook_delivery_metrics`](#webhook_delivery_metrics) | 15 | 8 |
| [`webhook_logs`](#webhook_logs) | 10 | 1 |
| [`webhook_retry_claims`](#webhook_retry_claims) | 7 | 1 |
| [`workspace_notifications`](#workspace_notifications) | 10 | 4 |

## Colunas por tabela

### _backup_custom_kits_pinned_20261118

| Coluna | Tipo |
|--------|------|
| `id` | `uuid NOT NULL` |
| `user_id` | `uuid` |
| `is_pinned` | `boolean` |
| `last_used_at` | `timestamp with time zone` |
| `updated_at` | `timestamp with time zone` |
| `backed_up_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### access_blocked_log

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid` |
| `email` | `text` |
| `ip_address` | `text NOT NULL` |
| `city` | `text` |
| `state` | `text` |
| `country` | `text` |
| `block_reason` | `text NOT NULL` |
| `user_agent` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 2 policy(ies).

### access_security_settings

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `ip_whitelist_enabled` | `boolean DEFAULT false NOT NULL` |
| `city_whitelist_enabled` | `boolean DEFAULT false NOT NULL` |
| `block_unknown_locations` | `boolean DEFAULT false NOT NULL` |
| `max_failed_attempts` | `integer DEFAULT 5 NOT NULL` |
| `lockout_duration_minutes` | `integer DEFAULT 15 NOT NULL` |
| `updated_by` | `uuid` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### admin_audit_log

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `action` | `text NOT NULL` |
| `resource_type` | `text NOT NULL` |
| `resource_id` | `text` |
| `details` | `jsonb DEFAULT '{}'::jsonb` |
| `ip_address` | `text` |
| `user_agent` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `request_id` | `text` |
| `started_at` | `timestamp with time zone` |
| `finished_at` | `timestamp with time zone` |
| `duration_ms` | `integer` |
| `status` | `text` |
| `payload_summary` | `jsonb DEFAULT '{}'::jsonb` |
| `source` | `text` |
| `previous_hash` | `text` |
| `current_hash` | `text` |

**RLS:** 2 policy(ies).

### admin_audit_log_default

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `action` | `text NOT NULL` |
| `resource_type` | `text NOT NULL` |
| `resource_id` | `text` |
| `details` | `jsonb DEFAULT '{}'::jsonb` |
| `ip_address` | `text` |
| `user_agent` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `request_id` | `text` |
| `started_at` | `timestamp with time zone` |
| `finished_at` | `timestamp with time zone` |
| `duration_ms` | `integer` |
| `status` | `text` |
| `payload_summary` | `jsonb DEFAULT '{}'::jsonb` |
| `source` | `text` |
| `previous_hash` | `text` |
| `current_hash` | `text` |

**RLS:** 2 policy(ies).

### admin_audit_log_y2024

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `action` | `text NOT NULL` |
| `resource_type` | `text NOT NULL` |
| `resource_id` | `text` |
| `details` | `jsonb DEFAULT '{}'::jsonb` |
| `ip_address` | `text` |
| `user_agent` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `request_id` | `text` |
| `started_at` | `timestamp with time zone` |
| `finished_at` | `timestamp with time zone` |
| `duration_ms` | `integer` |
| `status` | `text` |
| `payload_summary` | `jsonb DEFAULT '{}'::jsonb` |
| `source` | `text` |
| `previous_hash` | `text` |
| `current_hash` | `text` |

**RLS:** 2 policy(ies).

### admin_audit_log_y2025

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `action` | `text NOT NULL` |
| `resource_type` | `text NOT NULL` |
| `resource_id` | `text` |
| `details` | `jsonb DEFAULT '{}'::jsonb` |
| `ip_address` | `text` |
| `user_agent` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `request_id` | `text` |
| `started_at` | `timestamp with time zone` |
| `finished_at` | `timestamp with time zone` |
| `duration_ms` | `integer` |
| `status` | `text` |
| `payload_summary` | `jsonb DEFAULT '{}'::jsonb` |
| `source` | `text` |
| `previous_hash` | `text` |
| `current_hash` | `text` |

**RLS:** 2 policy(ies).

### admin_audit_log_y2026_m01

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `action` | `text NOT NULL` |
| `resource_type` | `text NOT NULL` |
| `resource_id` | `text` |
| `details` | `jsonb DEFAULT '{}'::jsonb` |
| `ip_address` | `text` |
| `user_agent` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `request_id` | `text` |
| `started_at` | `timestamp with time zone` |
| `finished_at` | `timestamp with time zone` |
| `duration_ms` | `integer` |
| `status` | `text` |
| `payload_summary` | `jsonb DEFAULT '{}'::jsonb` |
| `source` | `text` |
| `previous_hash` | `text` |
| `current_hash` | `text` |

**RLS:** 2 policy(ies).

### admin_audit_log_y2026_m02

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `action` | `text NOT NULL` |
| `resource_type` | `text NOT NULL` |
| `resource_id` | `text` |
| `details` | `jsonb DEFAULT '{}'::jsonb` |
| `ip_address` | `text` |
| `user_agent` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `request_id` | `text` |
| `started_at` | `timestamp with time zone` |
| `finished_at` | `timestamp with time zone` |
| `duration_ms` | `integer` |
| `status` | `text` |
| `payload_summary` | `jsonb DEFAULT '{}'::jsonb` |
| `source` | `text` |
| `previous_hash` | `text` |
| `current_hash` | `text` |

**RLS:** 2 policy(ies).

### admin_audit_log_y2026_m03

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `action` | `text NOT NULL` |
| `resource_type` | `text NOT NULL` |
| `resource_id` | `text` |
| `details` | `jsonb DEFAULT '{}'::jsonb` |
| `ip_address` | `text` |
| `user_agent` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `request_id` | `text` |
| `started_at` | `timestamp with time zone` |
| `finished_at` | `timestamp with time zone` |
| `duration_ms` | `integer` |
| `status` | `text` |
| `payload_summary` | `jsonb DEFAULT '{}'::jsonb` |
| `source` | `text` |
| `previous_hash` | `text` |
| `current_hash` | `text` |

**RLS:** 2 policy(ies).

### admin_audit_log_y2026_m04

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `action` | `text NOT NULL` |
| `resource_type` | `text NOT NULL` |
| `resource_id` | `text` |
| `details` | `jsonb DEFAULT '{}'::jsonb` |
| `ip_address` | `text` |
| `user_agent` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `request_id` | `text` |
| `started_at` | `timestamp with time zone` |
| `finished_at` | `timestamp with time zone` |
| `duration_ms` | `integer` |
| `status` | `text` |
| `payload_summary` | `jsonb DEFAULT '{}'::jsonb` |
| `source` | `text` |
| `previous_hash` | `text` |
| `current_hash` | `text` |

**RLS:** 2 policy(ies).

### admin_audit_log_y2026_m05

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `action` | `text NOT NULL` |
| `resource_type` | `text NOT NULL` |
| `resource_id` | `text` |
| `details` | `jsonb DEFAULT '{}'::jsonb` |
| `ip_address` | `text` |
| `user_agent` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `request_id` | `text` |
| `started_at` | `timestamp with time zone` |
| `finished_at` | `timestamp with time zone` |
| `duration_ms` | `integer` |
| `status` | `text` |
| `payload_summary` | `jsonb DEFAULT '{}'::jsonb` |
| `source` | `text` |
| `previous_hash` | `text` |
| `current_hash` | `text` |

**RLS:** 2 policy(ies).

### admin_audit_log_y2026_m06

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `action` | `text NOT NULL` |
| `resource_type` | `text NOT NULL` |
| `resource_id` | `text` |
| `details` | `jsonb DEFAULT '{}'::jsonb` |
| `ip_address` | `text` |
| `user_agent` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `request_id` | `text` |
| `started_at` | `timestamp with time zone` |
| `finished_at` | `timestamp with time zone` |
| `duration_ms` | `integer` |
| `status` | `text` |
| `payload_summary` | `jsonb DEFAULT '{}'::jsonb` |
| `source` | `text` |
| `previous_hash` | `text` |
| `current_hash` | `text` |

**RLS:** 2 policy(ies).

### admin_audit_log_y2026_m07

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `action` | `text NOT NULL` |
| `resource_type` | `text NOT NULL` |
| `resource_id` | `text` |
| `details` | `jsonb DEFAULT '{}'::jsonb` |
| `ip_address` | `text` |
| `user_agent` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `request_id` | `text` |
| `started_at` | `timestamp with time zone` |
| `finished_at` | `timestamp with time zone` |
| `duration_ms` | `integer` |
| `status` | `text` |
| `payload_summary` | `jsonb DEFAULT '{}'::jsonb` |
| `source` | `text` |
| `previous_hash` | `text` |
| `current_hash` | `text` |

**RLS:** 2 policy(ies).

### admin_audit_log_y2026_m08

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `action` | `text NOT NULL` |
| `resource_type` | `text NOT NULL` |
| `resource_id` | `text` |
| `details` | `jsonb DEFAULT '{}'::jsonb` |
| `ip_address` | `text` |
| `user_agent` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `request_id` | `text` |
| `started_at` | `timestamp with time zone` |
| `finished_at` | `timestamp with time zone` |
| `duration_ms` | `integer` |
| `status` | `text` |
| `payload_summary` | `jsonb DEFAULT '{}'::jsonb` |
| `source` | `text` |
| `previous_hash` | `text` |
| `current_hash` | `text` |

**RLS:** 2 policy(ies).

### admin_audit_log_y2026_m09

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `action` | `text NOT NULL` |
| `resource_type` | `text NOT NULL` |
| `resource_id` | `text` |
| `details` | `jsonb DEFAULT '{}'::jsonb` |
| `ip_address` | `text` |
| `user_agent` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `request_id` | `text` |
| `started_at` | `timestamp with time zone` |
| `finished_at` | `timestamp with time zone` |
| `duration_ms` | `integer` |
| `status` | `text` |
| `payload_summary` | `jsonb DEFAULT '{}'::jsonb` |
| `source` | `text` |
| `previous_hash` | `text` |
| `current_hash` | `text` |

**RLS:** 2 policy(ies).

### admin_audit_log_y2026_m10

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `action` | `text NOT NULL` |
| `resource_type` | `text NOT NULL` |
| `resource_id` | `text` |
| `details` | `jsonb DEFAULT '{}'::jsonb` |
| `ip_address` | `text` |
| `user_agent` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `request_id` | `text` |
| `started_at` | `timestamp with time zone` |
| `finished_at` | `timestamp with time zone` |
| `duration_ms` | `integer` |
| `status` | `text` |
| `payload_summary` | `jsonb DEFAULT '{}'::jsonb` |
| `source` | `text` |
| `previous_hash` | `text` |
| `current_hash` | `text` |

**RLS:** 2 policy(ies).

### admin_audit_log_y2026_m11

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `action` | `text NOT NULL` |
| `resource_type` | `text NOT NULL` |
| `resource_id` | `text` |
| `details` | `jsonb DEFAULT '{}'::jsonb` |
| `ip_address` | `text` |
| `user_agent` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `request_id` | `text` |
| `started_at` | `timestamp with time zone` |
| `finished_at` | `timestamp with time zone` |
| `duration_ms` | `integer` |
| `status` | `text` |
| `payload_summary` | `jsonb DEFAULT '{}'::jsonb` |
| `source` | `text` |
| `previous_hash` | `text` |
| `current_hash` | `text` |

**RLS:** 2 policy(ies).

### admin_audit_log_y2026_m12

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `action` | `text NOT NULL` |
| `resource_type` | `text NOT NULL` |
| `resource_id` | `text` |
| `details` | `jsonb DEFAULT '{}'::jsonb` |
| `ip_address` | `text` |
| `user_agent` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `request_id` | `text` |
| `started_at` | `timestamp with time zone` |
| `finished_at` | `timestamp with time zone` |
| `duration_ms` | `integer` |
| `status` | `text` |
| `payload_summary` | `jsonb DEFAULT '{}'::jsonb` |
| `source` | `text` |
| `previous_hash` | `text` |
| `current_hash` | `text` |

**RLS:** 2 policy(ies).

### admin_audit_log_y2027_m01

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `action` | `text NOT NULL` |
| `resource_type` | `text NOT NULL` |
| `resource_id` | `text` |
| `details` | `jsonb DEFAULT '{}'::jsonb` |
| `ip_address` | `text` |
| `user_agent` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `request_id` | `text` |
| `started_at` | `timestamp with time zone` |
| `finished_at` | `timestamp with time zone` |
| `duration_ms` | `integer` |
| `status` | `text` |
| `payload_summary` | `jsonb DEFAULT '{}'::jsonb` |
| `source` | `text` |
| `previous_hash` | `text` |
| `current_hash` | `text` |

**RLS:** 2 policy(ies).

### admin_audit_log_y2027_m02

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `action` | `text NOT NULL` |
| `resource_type` | `text NOT NULL` |
| `resource_id` | `text` |
| `details` | `jsonb DEFAULT '{}'::jsonb` |
| `ip_address` | `text` |
| `user_agent` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `request_id` | `text` |
| `started_at` | `timestamp with time zone` |
| `finished_at` | `timestamp with time zone` |
| `duration_ms` | `integer` |
| `status` | `text` |
| `payload_summary` | `jsonb DEFAULT '{}'::jsonb` |
| `source` | `text` |
| `previous_hash` | `text` |
| `current_hash` | `text` |

**RLS:** 2 policy(ies).

### admin_audit_log_y2027_m03

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `action` | `text NOT NULL` |
| `resource_type` | `text NOT NULL` |
| `resource_id` | `text` |
| `details` | `jsonb DEFAULT '{}'::jsonb` |
| `ip_address` | `text` |
| `user_agent` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `request_id` | `text` |
| `started_at` | `timestamp with time zone` |
| `finished_at` | `timestamp with time zone` |
| `duration_ms` | `integer` |
| `status` | `text` |
| `payload_summary` | `jsonb DEFAULT '{}'::jsonb` |
| `source` | `text` |
| `previous_hash` | `text` |
| `current_hash` | `text` |

**RLS:** 2 policy(ies).

### admin_config_audit

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `action_type` | `text NOT NULL` |
| `table_name` | `text NOT NULL` |
| `old_data` | `jsonb` |
| `new_data` | `jsonb` |
| `changed_by` | `uuid` |
| `changed_at` | `timestamp with time zone DEFAULT now()` |

**RLS:** 1 policy(ies).

### admin_settings

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `key` | `text NOT NULL` |
| `value` | `jsonb DEFAULT '{}'::jsonb NOT NULL` |
| `updated_by` | `uuid` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 3 policy(ies).

### ai_insights_cache

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `function_name` | `text NOT NULL` |
| `cache_key` | `text NOT NULL` |
| `payload` | `jsonb NOT NULL` |
| `model` | `text` |
| `tokens_input` | `integer` |
| `tokens_output` | `integer` |
| `duration_ms` | `integer` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `expires_at` | `timestamp with time zone DEFAULT (now() + '24:00:00'::interval) NOT NULL` |

**RLS:** 4 policy(ies).

### ai_usage_events

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `function_name` | `text NOT NULL` |
| `event_type` | `text NOT NULL` |
| `metadata` | `jsonb` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 2 policy(ies).

### ai_usage_logs

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `function_name` | `text NOT NULL` |
| `model` | `text` |
| `input_tokens` | `integer DEFAULT 0` |
| `output_tokens` | `integer DEFAULT 0` |
| `total_tokens` | `integer DEFAULT 0` |
| `estimated_cost_usd` | `numeric(10,6) DEFAULT 0` |
| `duration_ms` | `integer` |
| `status` | `text DEFAULT 'success'::text NOT NULL` |
| `error_message` | `text` |
| `metadata` | `jsonb DEFAULT '{}'::jsonb` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 3 policy(ies).

### ai_usage_quotas

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `role` | `public.app_role NOT NULL` |
| `monthly_limit` | `integer DEFAULT 100 NOT NULL` |
| `is_unlimited` | `boolean DEFAULT false NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### ai_workflows

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `owner_id` | `uuid NOT NULL` |
| `name` | `text NOT NULL` |
| `description` | `text DEFAULT ''::text NOT NULL` |
| `steps` | `jsonb DEFAULT '[]'::jsonb NOT NULL` |
| `status` | `text DEFAULT 'draft'::text NOT NULL` |
| `last_run_at` | `timestamp with time zone` |
| `last_run_status` | `text` |
| `last_run_summary` | `jsonb` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### art_file_attachments

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `mockup_id` | `uuid` |
| `quote_id` | `uuid` |
| `file_url` | `text NOT NULL` |
| `file_path` | `text NOT NULL` |
| `original_name` | `text NOT NULL` |
| `mime_type` | `text` |
| `file_size_bytes` | `bigint` |
| `file_extension` | `text` |
| `notes` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `quote_item_id` | `uuid` |
| `version_number` | `integer DEFAULT 1 NOT NULL` |
| `spec_snapshot` | `jsonb` |
| `status` | `text DEFAULT 'pending_review'::text NOT NULL` |
| `reviewed_by` | `uuid` |
| `reviewer_notes` | `text` |
| `reviewed_at` | `timestamp with time zone` |

**RLS:** 4 policy(ies).

### audit_evidence

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `feature` | `text NOT NULL` |
| `category` | `text NOT NULL` |
| `evidence_path` | `text NOT NULL` |
| `evidence_snippet` | `text NOT NULL` |
| `acceptance_criterion` | `text NOT NULL` |
| `priority` | `text DEFAULT 'P2'::text NOT NULL` |
| `status` | `text DEFAULT 'pendente'::text NOT NULL` |
| `reviewed_by` | `uuid` |
| `reviewed_at` | `timestamp with time zone` |
| `notes` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 2 policy(ies).

### audit_log

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid` |
| `action` | `text NOT NULL` |
| `entity_type` | `text NOT NULL` |
| `entity_id` | `text NOT NULL` |
| `old_values` | `jsonb` |
| `new_values` | `jsonb` |
| `ip_address` | `text` |
| `user_agent` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 2 policy(ies).

### bitrix_clients

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `bitrix_id` | `text NOT NULL` |
| `name` | `text NOT NULL` |
| `ramo` | `text` |
| `nicho` | `text` |
| `primary_color_name` | `text` |
| `primary_color_hex` | `text` |
| `email` | `text` |
| `phone` | `text` |
| `address` | `text` |
| `logo_url` | `text` |
| `total_spent` | `numeric(12,2) DEFAULT 0 NOT NULL` |
| `last_purchase_date` | `timestamp with time zone` |
| `synced_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### bitrix_deals

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `bitrix_id` | `text NOT NULL` |
| `bitrix_client_id` | `text NOT NULL` |
| `title` | `text NOT NULL` |
| `value` | `numeric(12,2) DEFAULT 0 NOT NULL` |
| `currency` | `text DEFAULT 'BRL'::text NOT NULL` |
| `stage` | `text` |
| `close_date` | `timestamp with time zone` |
| `created_at_bitrix` | `timestamp with time zone` |
| `synced_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### bitrix_sync_logs

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `synced_by` | `uuid` |
| `clients_synced` | `integer DEFAULT 0 NOT NULL` |
| `deals_synced` | `integer DEFAULT 0 NOT NULL` |
| `status` | `text DEFAULT 'pending'::text NOT NULL` |
| `error_message` | `text` |
| `started_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `completed_at` | `timestamp with time zone` |

**RLS:** 1 policy(ies).

### blog_posts

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `title` | `text NOT NULL` |
| `slug` | `text NOT NULL` |
| `content` | `text NOT NULL` |
| `excerpt` | `text` |
| `author_id` | `uuid` |
| `featured_image_url` | `text` |
| `category` | `text` |
| `is_published` | `boolean DEFAULT false` |
| `published_at` | `timestamp with time zone` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### bot_detection_log

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `ip_address` | `text NOT NULL` |
| `user_agent` | `text` |
| `endpoint` | `text NOT NULL` |
| `detection_reason` | `text NOT NULL` |
| `request_count` | `integer DEFAULT 1` |
| `blocked` | `boolean DEFAULT false NOT NULL` |
| `metadata` | `jsonb DEFAULT '{}'::jsonb` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 2 policy(ies).

### campaigns

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `name` | `text NOT NULL` |
| `description` | `text` |
| `start_date` | `timestamp with time zone` |
| `end_date` | `timestamp with time zone` |
| `status` | `text DEFAULT 'draft'::text` |
| `budget` | `numeric` |
| `created_at` | `timestamp with time zone DEFAULT now()` |
| `updated_at` | `timestamp with time zone DEFAULT now()` |

**RLS:** 1 policy(ies).

### cart_items

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `product_id` | `text NOT NULL` |
| `product_name` | `text NOT NULL` |
| `product_image_url` | `text` |
| `product_price` | `numeric NOT NULL` |
| `quantity` | `integer DEFAULT 1 NOT NULL` |
| `color_name` | `text` |
| `color_hex` | `text` |
| `metadata` | `jsonb DEFAULT '{}'::jsonb` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### cart_templates

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `name` | `text NOT NULL` |
| `description` | `text` |
| `items` | `jsonb DEFAULT '[]'::jsonb NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### catalog_marketing_terms

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `category` | `text NOT NULL` |
| `slug` | `text NOT NULL` |
| `name` | `text NOT NULL` |
| `description` | `text` |
| `is_active` | `boolean DEFAULT true NOT NULL` |
| `sort_order` | `integer DEFAULT 0 NOT NULL` |
| `created_by` | `uuid DEFAULT auth.uid()` |
| `updated_by` | `uuid` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### catalog_product_marketing

| Coluna | Tipo |
|--------|------|
| `product_id` | `text NOT NULL` |
| `term_id` | `uuid NOT NULL` |
| `created_by` | `uuid DEFAULT auth.uid()` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 3 policy(ies).

### category_icons

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `category_name` | `text NOT NULL` |
| `icon` | `text NOT NULL` |
| `description` | `text` |
| `is_active` | `boolean DEFAULT true NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### city_whitelist

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `city_name` | `text NOT NULL` |
| `state` | `text` |
| `country_code` | `text DEFAULT 'BR'::text NOT NULL` |
| `is_active` | `boolean DEFAULT true NOT NULL` |
| `created_by` | `uuid` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### cms_banners

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `title` | `text NOT NULL` |
| `image_url` | `text NOT NULL` |
| `link_url` | `text` |
| `start_at` | `timestamp with time zone` |
| `end_at` | `timestamp with time zone` |
| `is_active` | `boolean DEFAULT true` |
| `sort_order` | `integer DEFAULT 0` |
| `created_at` | `timestamp with time zone DEFAULT now()` |
| `updated_at` | `timestamp with time zone DEFAULT now()` |

**RLS:** 5 policy(ies).

### cms_config

| Coluna | Tipo |
|--------|------|
| `key` | `text NOT NULL` |
| `value` | `jsonb DEFAULT '{}'::jsonb NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### cms_sections

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `name` | `text NOT NULL` |
| `type` | `text NOT NULL` |
| `content` | `jsonb DEFAULT '{}'::jsonb` |
| `is_active` | `boolean DEFAULT true` |
| `sort_order` | `integer DEFAULT 0` |
| `created_at` | `timestamp with time zone DEFAULT now()` |
| `updated_at` | `timestamp with time zone DEFAULT now()` |

**RLS:** 5 policy(ies).

### collection_item_reactions

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `collection_id` | `uuid NOT NULL` |
| `item_id` | `uuid NOT NULL` |
| `anon_id` | `text NOT NULL` |
| `emoji` | `text NOT NULL` |
| `ip_hash` | `text` |
| `user_agent` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 2 policy(ies).

### collection_items

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `collection_id` | `uuid NOT NULL` |
| `product_id` | `text NOT NULL` |
| `color_name` | `text` |
| `color_hex` | `text` |
| `thumbnail_url` | `text` |
| `sort_order` | `integer DEFAULT 0` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `notes` | `text` |
| `price_at_save` | `numeric` |

**RLS:** 4 policy(ies).

### collection_items_trash

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `original_id` | `uuid NOT NULL` |
| `collection_id` | `uuid NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `product_id` | `text NOT NULL` |
| `color_name` | `text` |
| `color_hex` | `text` |
| `thumbnail_url` | `text` |
| `notes` | `text` |
| `price_at_save` | `numeric` |
| `sort_order` | `integer` |
| `deleted_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `expires_at` | `timestamp with time zone DEFAULT (now() + '30 days'::interval) NOT NULL` |

**RLS:** 3 policy(ies).

### collections

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `name` | `text NOT NULL` |
| `description` | `text` |
| `is_featured` | `boolean DEFAULT false NOT NULL` |
| `icon_color` | `text DEFAULT '#3b82f6'::text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `icon` | `text DEFAULT '📁'::text` |
| `client_id` | `text` |
| `client_name` | `text` |
| `share_token` | `text` |
| `share_expires_at` | `timestamp with time zone` |
| `is_public` | `boolean DEFAULT false NOT NULL` |

**RLS:** 4 policy(ies).

### comparison_reactions

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `comparison_id` | `uuid NOT NULL` |
| `item_index` | `integer DEFAULT 0 NOT NULL` |
| `emoji` | `text NOT NULL` |
| `anon_id` | `text NOT NULL` |
| `ip_hash` | `text` |
| `user_agent` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 2 policy(ies).

### component_media

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `component_id` | `text NOT NULL` |
| `product_id` | `text NOT NULL` |
| `media_type` | `text DEFAULT 'image'::text NOT NULL` |
| `url` | `text NOT NULL` |
| `title` | `text` |
| `sort_order` | `integer DEFAULT 0` |
| `is_cover` | `boolean DEFAULT false` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### connection_test_history

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `connection_id` | `uuid NOT NULL` |
| `tested_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `success` | `boolean DEFAULT false NOT NULL` |
| `latency_ms` | `integer` |
| `status_code` | `integer` |
| `error_message` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `triggered_by` | `text DEFAULT 'manual'::text NOT NULL` |
| `error_kind` | `text` |
| `request_method` | `text` |
| `request_url` | `text` |
| `response_headers` | `jsonb` |
| `response_body` | `text` |
| `dns_ms` | `integer` |
| `tcp_ms` | `integer` |
| `tls_ms` | `integer` |
| `ttfb_ms` | `integer` |
| `download_ms` | `integer` |
| `triggered_by_user_id` | `uuid` |
| `attempts` | `smallint DEFAULT 1 NOT NULL` |

**RLS:** 3 policy(ies).

### cooperativa_budgets

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `cooperativa_id` | `uuid NOT NULL` |
| `ano` | `integer NOT NULL` |
| `mes` | `integer NOT NULL` |
| `verba_total` | `numeric(14,2) DEFAULT 0 NOT NULL` |
| `limite_alcada` | `numeric(14,2)` |
| `observacoes` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 9 policy(ies).

### cooperativas

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `nome` | `text NOT NULL` |
| `codigo` | `text NOT NULL` |
| `cnpj` | `text` |
| `cidade` | `text` |
| `uf` | `text` |
| `is_active` | `boolean DEFAULT true NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `alcada_superior_threshold` | `numeric(12,2) DEFAULT 50000.00` |
| `central_id` | `uuid` |
| `sicoob_tema_id` | `uuid` |
| `email` | `text` |
| `phone` | `text` |
| `address` | `text` |

**RLS:** 4 policy(ies).

### cooperativas_parceiras

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `name` | `text NOT NULL` |
| `registration_number` | `text` |
| `contact_name` | `text` |
| `contact_email` | `text` |
| `phone` | `text` |
| `is_active` | `boolean DEFAULT true` |
| `created_at` | `timestamp with time zone DEFAULT now()` |
| `updated_at` | `timestamp with time zone DEFAULT now()` |

**RLS:** 1 policy(ies).

### cost_centers

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `cooperativa_id` | `uuid NOT NULL` |
| `codigo` | `text NOT NULL` |
| `nome` | `text NOT NULL` |
| `ativo` | `boolean DEFAULT true NOT NULL` |
| `observacoes` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 2 policy(ies).

### coupon_redemptions

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `coupon_id` | `uuid NOT NULL` |
| `coupon_code` | `text NOT NULL` |
| `user_id` | `uuid` |
| `quote_id` | `uuid` |
| `order_id` | `uuid` |
| `discount_amount` | `numeric(14,2) DEFAULT 0 NOT NULL` |
| `purchase_amount` | `numeric(14,2) DEFAULT 0 NOT NULL` |
| `source` | `text DEFAULT 'cart'::text NOT NULL` |
| `redeemed_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 2 policy(ies).

### coupons

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `code` | `text NOT NULL` |
| `discount_type` | `text NOT NULL` |
| `discount_value` | `numeric NOT NULL` |
| `min_purchase_amount` | `numeric DEFAULT 0` |
| `max_discount_amount` | `numeric` |
| `starts_at` | `timestamp with time zone` |
| `expires_at` | `timestamp with time zone` |
| `usage_limit` | `integer` |
| `usage_count` | `integer DEFAULT 0` |
| `is_active` | `boolean DEFAULT true` |
| `created_at` | `timestamp with time zone DEFAULT now()` |
| `updated_at` | `timestamp with time zone DEFAULT now()` |

**RLS:** 1 policy(ies).

### custom_kits

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `name` | `text DEFAULT 'Kit sem nome'::text NOT NULL` |
| `status` | `text DEFAULT 'draft'::text NOT NULL` |
| `box_data` | `jsonb` |
| `items_data` | `jsonb DEFAULT '[]'::jsonb NOT NULL` |
| `personalization_data` | `jsonb DEFAULT '{}'::jsonb NOT NULL` |
| `kit_quantity` | `integer DEFAULT 1 NOT NULL` |
| `box_price` | `numeric DEFAULT 0 NOT NULL` |
| `items_price` | `numeric DEFAULT 0 NOT NULL` |
| `personalization_price` | `numeric DEFAULT 0 NOT NULL` |
| `total_price` | `numeric DEFAULT 0 NOT NULL` |
| `volume_usage_percent` | `numeric DEFAULT 0 NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `kit_type` | `text DEFAULT 'montado'::text NOT NULL` |
| `color` | `text DEFAULT '#3B82F6'::text NOT NULL` |
| `tag` | `text` |
| `icon` | `text DEFAULT 'Package'::text NOT NULL` |
| `description` | `text` |
| `is_favorite` | `boolean DEFAULT false NOT NULL` |
| `last_used_at` | `timestamp with time zone` |
| `is_pinned` | `boolean DEFAULT false NOT NULL` |

**RLS:** 4 policy(ies).

### device_login_notifications

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `device_id` | `uuid` |
| `ip_address` | `text NOT NULL` |
| `user_agent` | `text` |
| `location` | `text` |
| `notification_sent_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `email_sent` | `boolean DEFAULT false` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### discount_approval_requests

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `quote_id` | `uuid NOT NULL` |
| `seller_id` | `uuid NOT NULL` |
| `requested_discount_percent` | `numeric NOT NULL` |
| `max_allowed_percent` | `numeric NOT NULL` |
| `status` | `text DEFAULT 'pending'::text NOT NULL` |
| `admin_id` | `uuid` |
| `admin_notes` | `text` |
| `seller_notes` | `text` |
| `responded_at` | `timestamp with time zone` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `requested_quote_row_version` | `integer` |
| `requested_real_discount_percent` | `numeric` |
| `approved_quote_row_version` | `integer` |

**RLS:** 1 policy(ies).

### e2e_cleanup_audit

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `email` | `text NOT NULL` |
| `user_id` | `uuid` |
| `dry_run` | `boolean DEFAULT true NOT NULL` |
| `status` | `text NOT NULL` |
| `reason` | `text` |
| `ip` | `text` |
| `user_agent` | `text` |
| `total_deleted` | `integer DEFAULT 0 NOT NULL` |
| `deleted_by_table` | `jsonb DEFAULT '{}'::jsonb NOT NULL` |
| `errors` | `jsonb DEFAULT '{}'::jsonb NOT NULL` |
| `duration_ms` | `integer DEFAULT 0 NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `seller_scope` | `text` |
| `seller_id` | `uuid` |
| `name_filter_prefix` | `text` |

**RLS:** 1 policy(ies).

### e2e_cleanup_rate_limit

| Coluna | Tipo |
|--------|------|
| `key` | `text NOT NULL` |
| `count` | `integer DEFAULT 0 NOT NULL` |
| `window_start` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 8 policy(ies).

### entity_versions

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `entity_type` | `text NOT NULL` |
| `entity_id` | `uuid NOT NULL` |
| `version_number` | `integer NOT NULL` |
| `data` | `jsonb DEFAULT '{}'::jsonb NOT NULL` |
| `changed_by` | `uuid` |
| `changed_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `change_summary` | `text` |

**RLS:** 2 policy(ies).

### espelho_colaboradores

| Coluna | Tipo |
|--------|------|
| `source_id` | `uuid NOT NULL` |
| `nome_completo` | `text` |
| `email_corporativo` | `text` |
| `matricula` | `text` |
| `cargo_nome` | `text` |
| `departamento_nome` | `text` |
| `status` | `text` |
| `data_admissao` | `date` |
| `ativo` | `boolean DEFAULT true NOT NULL` |
| `source_hash` | `text` |
| `synced_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### espelho_fornecedores

| Coluna | Tipo |
|--------|------|
| `source_id` | `uuid NOT NULL` |
| `company_id` | `uuid NOT NULL` |
| `supplier_id` | `uuid` |
| `razao_social` | `text` |
| `nome_fantasia` | `text` |
| `nome_crm` | `text` |
| `cnpj` | `text` |
| `inscricao_estadual` | `text` |
| `website` | `text` |
| `status` | `text` |
| `logo_url` | `text` |
| `categoria` | `text` |
| `tipo_fornecedor` | `text` |
| `produtos` | `text[]` |
| `servicos` | `text[]` |
| `perfil_preco` | `text` |
| `prazo_entrega_medio` | `numeric` |
| `pedido_minimo` | `numeric` |
| `forma_pagamento` | `text` |
| `prazo_pagamento` | `text` |
| `api_url` | `text` |
| `tem_integracao` | `boolean` |
| `homologado` | `boolean` |
| `ativo` | `boolean DEFAULT true NOT NULL` |
| `source_hash` | `text` |
| `synced_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### espelho_transportadoras

| Coluna | Tipo |
|--------|------|
| `source_id` | `uuid NOT NULL` |
| `company_id` | `uuid NOT NULL` |
| `carrier_id` | `uuid` |
| `razao_social` | `text` |
| `nome_fantasia` | `text` |
| `nome_crm` | `text` |
| `cnpj` | `text` |
| `website` | `text` |
| `status` | `text` |
| `logo_url` | `text` |
| `tipo_transporte` | `text` |
| `estados_atendidos` | `text[]` |
| `cidades_atendidas` | `text[]` |
| `prazo_por_trecho` | `jsonb` |
| `tipo_frete` | `text` |
| `tabela_frete` | `jsonb` |
| `transportadora_validada` | `boolean` |
| `homologado` | `boolean` |
| `score_geral` | `numeric` |
| `ativo` | `boolean DEFAULT true NOT NULL` |
| `source_hash` | `text` |
| `synced_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### expert_conversations

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `seller_id` | `uuid NOT NULL` |
| `client_id` | `text` |
| `title` | `text DEFAULT 'Nova Conversa'::text NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### expert_messages

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `conversation_id` | `uuid NOT NULL` |
| `role` | `text DEFAULT 'user'::text NOT NULL` |
| `content` | `text NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### export_audit_log

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `job_id` | `uuid` |
| `user_id` | `uuid` |
| `export_type` | `text` |
| `filters` | `jsonb` |
| `record_count` | `integer` |
| `status` | `text` |
| `file_url` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now()` |

**RLS:** 1 policy(ies).

### export_jobs

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `export_type` | `text NOT NULL` |
| `entity_type` | `text NOT NULL` |
| `filters` | `jsonb DEFAULT '{}'::jsonb` |
| `status` | `text DEFAULT 'pending'::text NOT NULL` |
| `attempts` | `integer DEFAULT 0` |
| `max_attempts` | `integer DEFAULT 3` |
| `error_message` | `text` |
| `file_url` | `text` |
| `total_count` | `integer DEFAULT 0` |
| `created_at` | `timestamp with time zone DEFAULT now()` |
| `updated_at` | `timestamp with time zone DEFAULT now()` |
| `file_path` | `text` |

**RLS:** 2 policy(ies).

### external_connections

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `type` | `text NOT NULL` |
| `name` | `text NOT NULL` |
| `config` | `jsonb DEFAULT '{}'::jsonb NOT NULL` |
| `secret_refs` | `text[] DEFAULT ARRAY[]::text[] NOT NULL` |
| `status` | `text DEFAULT 'unconfigured'::text NOT NULL` |
| `last_test_at` | `timestamp with time zone` |
| `last_test_ok` | `boolean` |
| `last_test_message` | `text` |
| `created_by` | `uuid NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `last_latency_ms` | `integer` |
| `env_key` | `text` |
| `auto_test_enabled` | `boolean DEFAULT true NOT NULL` |

**RLS:** 1 policy(ies).

### external_connections_sync_log

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `ran_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `triggered_by_user_id` | `uuid` |
| `triggered_by_secret_name` | `text` |
| `trigger_op` | `text` |
| `processed` | `integer DEFAULT 0 NOT NULL` |
| `created_count` | `integer DEFAULT 0 NOT NULL` |
| `updated_count` | `integer DEFAULT 0 NOT NULL` |
| `status` | `text DEFAULT 'ok'::text NOT NULL` |
| `error_message` | `text` |
| `duration_ms` | `integer` |
| `details` | `jsonb DEFAULT '{}'::jsonb` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### favorite_item_reactions

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `item_id` | `uuid NOT NULL` |
| `list_id` | `uuid NOT NULL` |
| `anon_id` | `text NOT NULL` |
| `emoji` | `text NOT NULL` |
| `ip_hash` | `text` |
| `user_agent` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 2 policy(ies).

### favorite_items

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `list_id` | `uuid NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `product_id` | `text NOT NULL` |
| `variant_id` | `text` |
| `variant_info` | `jsonb` |
| `note` | `text` |
| `price_at_save` | `numeric(12,2)` |
| `added_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### favorite_items_trash

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `original_id` | `uuid NOT NULL` |
| `list_id` | `uuid NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `product_id` | `text NOT NULL` |
| `variant_id` | `text` |
| `variant_info` | `jsonb` |
| `note` | `text` |
| `price_at_save` | `numeric(12,2)` |
| `deleted_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `expires_at` | `timestamp with time zone DEFAULT (now() + '30 days'::interval) NOT NULL` |

**RLS:** 1 policy(ies).

### favorite_lists

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `name` | `text DEFAULT 'Minha lista'::text NOT NULL` |
| `description` | `text` |
| `color` | `text DEFAULT '#3B82F6'::text NOT NULL` |
| `icon` | `text DEFAULT 'Heart'::text NOT NULL` |
| `is_default` | `boolean DEFAULT false NOT NULL` |
| `is_archived` | `boolean DEFAULT false NOT NULL` |
| `client_id` | `text` |
| `client_name` | `text` |
| `shared_token` | `text` |
| `shared_expires_at` | `timestamp with time zone` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### file_scan_logs

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid` |
| `bucket` | `character varying(255) NOT NULL` |
| `path` | `text NOT NULL` |
| `hash` | `character varying(64) NOT NULL` |
| `scan_result` | `jsonb DEFAULT '{}'::jsonb NOT NULL` |
| `status_code` | `integer NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now()` |

**RLS:** 1 policy(ies).

### follow_up_reminders

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `quote_id` | `text NOT NULL` |
| `seller_id` | `uuid NOT NULL` |
| `reminder_type` | `text DEFAULT 'expiring'::text NOT NULL` |
| `scheduled_for` | `timestamp with time zone NOT NULL` |
| `is_sent` | `boolean DEFAULT false NOT NULL` |
| `sent_at` | `timestamp with time zone` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `title` | `text DEFAULT ''::text` |
| `notes` | `text` |
| `is_completed` | `boolean DEFAULT false NOT NULL` |
| `completed_at` | `timestamp with time zone` |

**RLS:** 1 policy(ies).

### generated_mockups

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `seller_id` | `uuid NOT NULL` |
| `client_id` | `text` |
| `client_name` | `text` |
| `product_id` | `text` |
| `product_name` | `text` |
| `product_sku` | `text` |
| `technique_id` | `text` |
| `technique_name` | `text` |
| `logo_url` | `text` |
| `mockup_url` | `text` |
| `layout_url` | `text` |
| `position_x` | `numeric` |
| `position_y` | `numeric` |
| `logo_width_cm` | `numeric` |
| `logo_height_cm` | `numeric` |
| `location_name` | `text` |
| `colors_count` | `integer` |
| `annotations` | `jsonb` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### hardening_health_snapshots

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `snapshot_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `score` | `integer NOT NULL` |
| `max_score` | `integer DEFAULT 5 NOT NULL` |
| `failures` | `text[] DEFAULT ARRAY[]::text[] NOT NULL` |
| `details` | `jsonb DEFAULT '{}'::jsonb NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### health_probe_runs

| Coluna | Tipo |
|--------|------|
| `id` | `bigint NOT NULL` |
| `target` | `text NOT NULL` |
| `status_code` | `integer` |
| `latency_ms` | `integer` |
| `ok` | `boolean NOT NULL` |
| `error_message` | `text` |
| `probed_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### inbound_webhook_endpoints

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `slug` | `text NOT NULL` |
| `name` | `text NOT NULL` |
| `source_system` | `text NOT NULL` |
| `hmac_secret_ref` | `text NOT NULL` |
| `allowed_events` | `text[] DEFAULT ARRAY[]::text[] NOT NULL` |
| `active` | `boolean DEFAULT true NOT NULL` |
| `description` | `text` |
| `created_by` | `uuid NOT NULL` |
| `last_received_at` | `timestamp with time zone` |
| `total_received` | `integer DEFAULT 0 NOT NULL` |
| `total_invalid` | `integer DEFAULT 0 NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### inbound_webhook_events

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `endpoint_id` | `uuid NOT NULL` |
| `event_type` | `text` |
| `payload` | `jsonb` |
| `signature_valid` | `boolean DEFAULT false NOT NULL` |
| `processed` | `boolean DEFAULT false NOT NULL` |
| `error` | `text` |
| `source_ip` | `text` |
| `received_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `handler` | `text` |
| `handler_status` | `text` |
| `handler_attempts` | `integer DEFAULT 0 NOT NULL` |
| `handler_next_attempt_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `handler_leased_until` | `timestamp with time zone` |
| `handler_error` | `text` |
| `handler_processed_at` | `timestamp with time zone` |

**RLS:** 2 policy(ies).

### industry_recommendation_products

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `recommendation_id` | `uuid NOT NULL` |
| `name` | `text NOT NULL` |
| `category` | `text DEFAULT ''::text NOT NULL` |
| `price_from` | `numeric(12,2) DEFAULT 0 NOT NULL` |
| `price_to` | `numeric(12,2) DEFAULT 0 NOT NULL` |
| `reason` | `text DEFAULT ''::text NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 2 policy(ies).

### industry_recommendations

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `ramo` | `text NOT NULL` |
| `aliases` | `text[] DEFAULT '{}'::text[] NOT NULL` |
| `categories` | `text[] DEFAULT '{}'::text[] NOT NULL` |
| `rationale` | `text DEFAULT ''::text NOT NULL` |
| `is_fallback` | `boolean DEFAULT false NOT NULL` |
| `is_active` | `boolean DEFAULT true NOT NULL` |
| `updated_by` | `uuid` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 2 policy(ies).

### integration_credentials

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `secret_name` | `text NOT NULL` |
| `secret_value` | `text NOT NULL` |
| `masked_suffix` | `text` |
| `length` | `integer` |
| `notes` | `text` |
| `updated_by` | `uuid` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### ip_access_control

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `ip_address` | `text NOT NULL` |
| `list_type` | `text NOT NULL` |
| `reason` | `text` |
| `expires_at` | `timestamp with time zone` |
| `created_by` | `uuid NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 2 policy(ies).

### ip_whitelist

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `ip_address` | `text NOT NULL` |
| `label` | `text` |
| `is_active` | `boolean DEFAULT true NOT NULL` |
| `created_by` | `uuid` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### kit_collaborators

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `kit_id` | `uuid NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `permission` | `text DEFAULT 'view'::text NOT NULL` |
| `invited_by` | `uuid` |
| `invited_email` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### kit_comments

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `kit_id` | `uuid NOT NULL` |
| `author_id` | `uuid NOT NULL` |
| `parent_id` | `uuid` |
| `item_anchor` | `text` |
| `body` | `text NOT NULL` |
| `resolved` | `boolean DEFAULT false NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### kit_share_tokens

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `kit_id` | `uuid NOT NULL` |
| `seller_id` | `uuid NOT NULL` |
| `token` | `text DEFAULT encode(extensions.gen_random_bytes(32), 'hex'::text) NOT NULL` |
| `client_name` | `text` |
| `client_email` | `text` |
| `status` | `text DEFAULT 'active'::text NOT NULL` |
| `expires_at` | `timestamp with time zone DEFAULT (now() + '30 days'::interval)` |
| `viewed_at` | `timestamp with time zone` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `snapshot` | `jsonb` |
| `snapshot_version` | `integer` |

**RLS:** 1 policy(ies).

### kit_templates

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `name` | `text NOT NULL` |
| `description` | `text` |
| `category` | `text DEFAULT 'Geral'::text NOT NULL` |
| `color` | `text DEFAULT '#3B82F6'::text NOT NULL` |
| `icon` | `text DEFAULT 'Package'::text NOT NULL` |
| `tag` | `text` |
| `cover_image_url` | `text` |
| `box_data` | `jsonb` |
| `items_data` | `jsonb DEFAULT '[]'::jsonb NOT NULL` |
| `personalization_data` | `jsonb DEFAULT '{}'::jsonb NOT NULL` |
| `total_price` | `numeric DEFAULT 0 NOT NULL` |
| `volume_usage_percent` | `numeric DEFAULT 0 NOT NULL` |
| `usage_count` | `integer DEFAULT 0 NOT NULL` |
| `is_active` | `boolean DEFAULT true NOT NULL` |
| `created_by` | `uuid` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### kit_variants

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `kit_master_id` | `uuid NOT NULL` |
| `label` | `text NOT NULL` |
| `sort_order` | `integer DEFAULT 0 NOT NULL` |
| `box_data` | `jsonb` |
| `items_data` | `jsonb DEFAULT '[]'::jsonb NOT NULL` |
| `personalization_data` | `jsonb DEFAULT '{}'::jsonb NOT NULL` |
| `kit_quantity` | `integer DEFAULT 1 NOT NULL` |
| `total_price` | `numeric DEFAULT 0 NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### limit_increase_requests

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `pa_id` | `uuid` |
| `requested_by` | `uuid DEFAULT auth.uid()` |
| `current_limit` | `numeric(12,2)` |
| `requested_limit` | `numeric(12,2)` |
| `reason` | `text` |
| `status` | `text DEFAULT 'pending'::text` |
| `approved_by` | `uuid` |
| `rejection_reason` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now()` |
| `updated_at` | `timestamp with time zone DEFAULT now()` |

**RLS:** 4 policy(ies).

### login_attempts

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `email` | `text NOT NULL` |
| `user_id` | `uuid` |
| `ip_address` | `text DEFAULT 'unknown'::text NOT NULL` |
| `user_agent` | `text` |
| `success` | `boolean DEFAULT false NOT NULL` |
| `failure_reason` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 3 policy(ies).

### magic_up_brand_kits

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `client_id` | `text` |
| `client_name` | `text` |
| `logo_urls` | `jsonb DEFAULT '[]'::jsonb NOT NULL` |
| `primary_color` | `text` |
| `secondary_color` | `text` |
| `tone_of_voice` | `text` |
| `visual_style` | `text` |
| `required_words` | `text[] DEFAULT '{}'::text[] NOT NULL` |
| `forbidden_words` | `text[] DEFAULT '{}'::text[] NOT NULL` |
| `notes` | `text` |
| `metadata` | `jsonb DEFAULT '{}'::jsonb NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### magic_up_campaigns

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `client_id` | `text` |
| `client_name` | `text` |
| `title` | `text DEFAULT 'Campanha Magic Up'::text NOT NULL` |
| `objective` | `text` |
| `channel` | `text` |
| `audience` | `text` |
| `tone` | `text` |
| `cta` | `text` |
| `occasion` | `text` |
| `status` | `text DEFAULT 'draft'::text NOT NULL` |
| `metadata` | `jsonb DEFAULT '{}'::jsonb NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### magic_up_comments

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `generation_id` | `uuid NOT NULL` |
| `author_name` | `text DEFAULT 'Cliente'::text NOT NULL` |
| `comment` | `text NOT NULL` |
| `is_public` | `boolean DEFAULT true NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### magic_up_generations

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `product_name` | `text` |
| `scene_title` | `text` |
| `scene_category` | `text` |
| `client_name` | `text` |
| `generated_image_url` | `text` |
| `is_favorite` | `boolean DEFAULT false` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `campaign_id` | `uuid` |
| `product_id` | `text` |
| `product_sku` | `text` |
| `prompt_text` | `text` |
| `model` | `text` |
| `channel` | `text` |
| `aspect_ratio` | `text` |
| `quality_score` | `integer` |
| `status` | `text DEFAULT 'draft'::text NOT NULL` |
| `tags` | `text[] DEFAULT '{}'::text[] NOT NULL` |
| `metadata` | `jsonb DEFAULT '{}'::jsonb NOT NULL` |
| `copy_pack` | `jsonb DEFAULT '{}'::jsonb NOT NULL` |
| `export_presets` | `jsonb DEFAULT '[]'::jsonb NOT NULL` |

**RLS:** 1 policy(ies).

### magic_up_public_shares

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `generation_id` | `uuid` |
| `campaign_id` | `uuid` |
| `share_token` | `text DEFAULT encode(extensions.gen_random_bytes(24), 'hex'::text) NOT NULL` |
| `expires_at` | `timestamp with time zone` |
| `allow_download` | `boolean DEFAULT true NOT NULL` |
| `allow_comments` | `boolean DEFAULT true NOT NULL` |
| `status` | `text DEFAULT 'active'::text NOT NULL` |
| `metadata` | `jsonb DEFAULT '{}'::jsonb NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### magic_up_reactions

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `generation_id` | `uuid NOT NULL` |
| `reaction_type` | `text NOT NULL` |
| `ip_hash` | `text` |
| `user_agent` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### manager_notification_config

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid` |
| `slack_webhook_url` | `text` |
| `email_enabled` | `boolean DEFAULT true` |
| `slack_enabled` | `boolean DEFAULT false` |
| `created_at` | `timestamp with time zone DEFAULT now()` |

**RLS:** 1 policy(ies).

### mcp_access_violations

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid` |
| `reason` | `text NOT NULL` |
| `source` | `text NOT NULL` |
| `operation` | `text` |
| `target_key_id` | `uuid` |
| `ip_address` | `text` |
| `user_agent` | `text` |
| `request_id` | `text` |
| `details` | `jsonb DEFAULT '{}'::jsonb NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### mcp_api_keys

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `name` | `text NOT NULL` |
| `key_hash` | `text NOT NULL` |
| `key_prefix` | `text NOT NULL` |
| `scopes` | `text[] DEFAULT ARRAY[]::text[] NOT NULL` |
| `description` | `text` |
| `created_by` | `uuid NOT NULL` |
| `last_used_at` | `timestamp with time zone` |
| `expires_at` | `timestamp with time zone` |
| `revoked_at` | `timestamp with time zone` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `rotated_from` | `uuid` |

**RLS:** 4 policy(ies).

### mcp_full_grantors

| Coluna | Tipo |
|--------|------|
| `user_id` | `uuid NOT NULL` |
| `granted_by` | `uuid` |
| `reason` | `text` |
| `granted_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### mcp_key_auto_revocations

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `key_id` | `uuid NOT NULL` |
| `created_by` | `uuid NOT NULL` |
| `revoked_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `source` | `text NOT NULL` |
| `reason` | `text DEFAULT 'creator_lost_dev_role'::text NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### mockup_drafts

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `draft_key` | `text DEFAULT 'default'::text NOT NULL` |
| `product_id` | `text` |
| `product_name` | `text` |
| `technique_id` | `text` |
| `technique_name` | `text` |
| `client_id` | `text` |
| `client_name` | `text` |
| `personalization_areas` | `jsonb DEFAULT '[]'::jsonb` |
| `logo_data` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### mockup_prompt_configs

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `config_key` | `text NOT NULL` |
| `label` | `text NOT NULL` |
| `prompt_text` | `text NOT NULL` |
| `ai_model` | `text DEFAULT 'google/gemini-2.5-flash-image-preview'::text NOT NULL` |
| `technique_id` | `uuid` |
| `is_active` | `boolean DEFAULT true NOT NULL` |
| `version` | `integer DEFAULT 1 NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### mockup_prompt_history

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `config_id` | `uuid NOT NULL` |
| `config_key` | `text NOT NULL` |
| `old_prompt` | `text` |
| `new_prompt` | `text NOT NULL` |
| `ai_model` | `text NOT NULL` |
| `version` | `integer NOT NULL` |
| `changed_by` | `uuid` |
| `change_notes` | `text` |
| `changed_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 2 policy(ies).

### mockup_templates

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `name` | `text NOT NULL` |
| `description` | `text` |
| `product_id` | `text` |
| `product_name` | `text` |
| `technique_id` | `text` |
| `technique_name` | `text` |
| `personalization_areas` | `jsonb DEFAULT '[]'::jsonb NOT NULL` |
| `thumbnail_url` | `text` |
| `usage_count` | `integer DEFAULT 0 NOT NULL` |
| `is_favorite` | `boolean DEFAULT false NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### monthly_health_reports

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `period` | `text NOT NULL` |
| `status` | `text NOT NULL` |
| `metrics` | `jsonb DEFAULT '{}'::jsonb NOT NULL` |
| `recipients` | `text[] DEFAULT '{}'::text[] NOT NULL` |
| `generated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `sent_at` | `timestamp with time zone` |
| `provider_message_id` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### newsletter_subscribers

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `email` | `text NOT NULL` |
| `full_name` | `text` |
| `is_active` | `boolean DEFAULT true` |
| `source` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now()` |
| `updated_at` | `timestamp with time zone DEFAULT now()` |

**RLS:** 5 policy(ies).

### notification_channels

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `name` | `text NOT NULL` |
| `provider_name` | `text NOT NULL` |
| `is_active` | `boolean DEFAULT true` |
| `config` | `jsonb DEFAULT '{}'::jsonb` |
| `created_at` | `timestamp with time zone DEFAULT now()` |

**RLS:** 4 policy(ies).

### notification_digests

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid` |
| `subject` | `text` |
| `content_data` | `jsonb NOT NULL` |
| `status` | `text DEFAULT 'pending'::text` |
| `scheduled_for` | `timestamp with time zone NOT NULL` |
| `sent_at` | `timestamp with time zone` |
| `error_log` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now()` |

**RLS:** 1 policy(ies).

### notification_logs

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid` |
| `channel` | `text NOT NULL` |
| `provider_response` | `jsonb` |
| `status` | `text NOT NULL` |
| `error_code` | `text` |
| `execution_time_ms` | `integer` |
| `created_at` | `timestamp with time zone DEFAULT now()` |

**RLS:** 1 policy(ies).

### notification_preferences

| Coluna | Tipo |
|--------|------|
| `user_id` | `uuid NOT NULL` |
| `email_enabled` | `boolean DEFAULT true` |
| `push_enabled` | `boolean DEFAULT false` |
| `whatsapp_enabled` | `boolean DEFAULT false` |
| `events_config` | `jsonb DEFAULT '{"new_order": true, "pilot_update": true, "order_status_change": true}'::jsonb` |
| `dnd_enabled` | `boolean DEFAULT false` |
| `dnd_start` | `time without time zone DEFAULT '22:00:00'::time without time zone` |
| `dnd_end` | `time without time zone DEFAULT '08:00:00'::time without time zone` |
| `digest_enabled` | `boolean DEFAULT false` |
| `digest_frequency` | `text DEFAULT 'daily'::text` |
| `channel_priorities` | `jsonb DEFAULT '{"push": 2, "email": 1, "whatsapp": 3}'::jsonb` |

**RLS:** 1 policy(ies).

### notification_templates

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `system` | `text NOT NULL` |
| `event_type` | `text NOT NULL` |
| `channel` | `text NOT NULL` |
| `title_template` | `text NOT NULL` |
| `message_template` | `text NOT NULL` |
| `variables` | `text[]` |
| `default_priority` | `integer DEFAULT 1` |
| `created_at` | `timestamp with time zone DEFAULT now()` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_by` | `uuid` |

**RLS:** 4 policy(ies).

### notifications

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid` |
| `title` | `text NOT NULL` |
| `message` | `text NOT NULL` |
| `type` | `text DEFAULT 'info'::text NOT NULL` |
| `category` | `text DEFAULT 'system'::text` |
| `source_system` | `text NOT NULL` |
| `source_entity_type` | `text` |
| `source_entity_id` | `uuid` |
| `channels` | `text[] DEFAULT ARRAY['in_app'::text]` |
| `is_read` | `boolean DEFAULT false` |
| `read_at` | `timestamp with time zone` |
| `group_key` | `text` |
| `is_grouped` | `boolean DEFAULT false` |
| `group_count` | `integer DEFAULT 1` |
| `action_url` | `text` |
| `action_label` | `text` |
| `action_data` | `jsonb` |
| `priority` | `integer DEFAULT 0` |
| `scheduled_for` | `timestamp with time zone` |
| `expires_at` | `timestamp with time zone` |
| `delivered_at` | `timestamp with time zone` |
| `delivery_status` | `jsonb DEFAULT '{}'::jsonb` |
| `created_at` | `timestamp with time zone DEFAULT now()` |
| `updated_at` | `timestamp with time zone DEFAULT now()` |

**RLS:** 4 policy(ies).

### optimization_queue

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `title` | `text NOT NULL` |
| `description` | `text` |
| `category` | `text DEFAULT 'performance'::text NOT NULL` |
| `priority` | `integer DEFAULT 100 NOT NULL` |
| `status` | `text DEFAULT 'pending'::text NOT NULL` |
| `result` | `jsonb` |
| `error` | `text` |
| `guardrail_status` | `text` |
| `started_at` | `timestamp with time zone` |
| `finished_at` | `timestamp with time zone` |
| `created_by` | `uuid` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### optimization_queue_runs

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `queue_id` | `uuid NOT NULL` |
| `status` | `text NOT NULL` |
| `notes` | `text` |
| `guardrail_status` | `text` |
| `duration_ms` | `integer` |
| `executed_by` | `uuid` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### order_approval_history

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `order_id` | `uuid` |
| `approver_id` | `uuid` |
| `decision` | `text NOT NULL` |
| `subtotal_at_time` | `numeric(12,2)` |
| `threshold_at_time` | `numeric(12,2)` |
| `reason` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now()` |

**RLS:** 2 policy(ies).

### order_audit_events

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `order_id` | `uuid NOT NULL` |
| `event_type` | `text NOT NULL` |
| `event_category` | `text NOT NULL` |
| `actor_id` | `uuid` |
| `actor_name` | `text` |
| `actor_role` | `text` |
| `description` | `text NOT NULL` |
| `metadata` | `jsonb DEFAULT '{}'::jsonb` |
| `occurred_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `created_by_name` | `text` |
| `category` | `text DEFAULT 'status_change'::text` |
| `observations` | `text` |

**RLS:** 5 policy(ies).

### order_comments

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `order_id` | `uuid NOT NULL` |
| `parent_id` | `uuid` |
| `author_id` | `uuid NOT NULL` |
| `author_role` | `text` |
| `content` | `text NOT NULL` |
| `attachments` | `jsonb DEFAULT '[]'::jsonb` |
| `read_by` | `jsonb DEFAULT '[]'::jsonb` |
| `is_internal` | `boolean DEFAULT false NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `edited_at` | `timestamp with time zone` |

**RLS:** 5 policy(ies).

### order_consolidation_orders

| Coluna | Tipo |
|--------|------|
| `consolidation_id` | `uuid NOT NULL` |
| `order_id` | `uuid NOT NULL` |
| `order_total_snapshot` | `numeric(14,2) NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### order_consolidations

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `singular_id` | `uuid NOT NULL` |
| `vendedor_id` | `uuid NOT NULL` |
| `status` | `text DEFAULT 'draft'::text NOT NULL` |
| `total_value` | `numeric(12,2) DEFAULT 0 NOT NULL` |
| `order_count` | `integer DEFAULT 0 NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `consolidated_by` | `uuid` |
| `idempotency_key` | `uuid` |
| `received_at` | `timestamp with time zone` |

**RLS:** 1 policy(ies).

### order_duplicate_requests

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `actor_id` | `uuid NOT NULL` |
| `source_order_id` | `uuid NOT NULL` |
| `idempotency_key` | `uuid NOT NULL` |
| `duplicated_order_id` | `uuid NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### order_invoices

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `order_id` | `uuid NOT NULL` |
| `invoice_number` | `text NOT NULL` |
| `access_key` | `text` |
| `serie` | `text` |
| `issue_date` | `date` |
| `due_date` | `date` |
| `amount` | `numeric(14,2) NOT NULL` |
| `pdf_url` | `text` |
| `xml_url` | `text` |
| `status` | `text DEFAULT 'issued'::text NOT NULL` |
| `notes` | `text` |
| `created_by` | `uuid` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### order_items

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `order_id` | `uuid NOT NULL` |
| `product_id` | `text` |
| `product_sku` | `text` |
| `product_name` | `text` |
| `product_image_url` | `text` |
| `quantity` | `integer DEFAULT 1` |
| `unit_price` | `numeric DEFAULT 0` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `organization_id` | `uuid` |

**RLS:** 4 policy(ies).

### order_logistics

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `order_id` | `uuid NOT NULL` |
| `tracking_code` | `text` |
| `carrier_name` | `text` |
| `estimated_delivery` | `timestamp with time zone` |
| `actual_delivery` | `timestamp with time zone` |
| `delivery_photo_url` | `text` |
| `delivery_status` | `text DEFAULT 'pending'::text` |
| `notes` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now()` |
| `updated_at` | `timestamp with time zone DEFAULT now()` |

**RLS:** 4 policy(ies).

### order_logistics_tracking

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `order_id` | `uuid NOT NULL` |
| `tracking_code` | `text` |
| `carrier` | `text` |
| `carrier_url` | `text` |
| `estimated_delivery` | `date` |
| `actual_delivery_at` | `timestamp with time zone` |
| `delivery_photo_url` | `text` |
| `recipient_name` | `text` |
| `weight_kg` | `numeric(10,3)` |
| `volumes` | `integer` |
| `notes` | `text` |
| `created_by` | `uuid` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 5 policy(ies).

### order_payments

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `order_id` | `uuid NOT NULL` |
| `invoice_id` | `uuid` |
| `amount` | `numeric(14,2) NOT NULL` |
| `payment_method` | `text NOT NULL` |
| `payment_date` | `date NOT NULL` |
| `receipt_url` | `text` |
| `reference` | `text` |
| `notes` | `text` |
| `created_by` | `uuid` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### order_pilot_approvals

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `order_id` | `uuid NOT NULL` |
| `order_item_id` | `uuid` |
| `mockup_url` | `text NOT NULL` |
| `mockup_thumbnail_url` | `text` |
| `status` | `text DEFAULT 'pending'::text NOT NULL` |
| `reviewer_name` | `text` |
| `reviewer_notes` | `text` |
| `reviewed_at` | `timestamp with time zone` |
| `revision_round` | `integer DEFAULT 1 NOT NULL` |
| `parent_approval_id` | `uuid` |
| `created_by` | `uuid` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 5 policy(ies).

### order_template_items

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `template_id` | `uuid NOT NULL` |
| `product_id` | `text NOT NULL` |
| `variant_sku` | `text` |
| `product_name` | `text` |
| `quantity` | `integer NOT NULL` |
| `unit_price` | `numeric(14,4)` |
| `notes` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 5 policy(ies).

### order_templates

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `name` | `text NOT NULL` |
| `description` | `text` |
| `source_order_id` | `uuid` |
| `client_id` | `text` |
| `is_favorite` | `boolean DEFAULT false NOT NULL` |
| `use_count` | `integer DEFAULT 0 NOT NULL` |
| `last_used_at` | `timestamp with time zone` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 5 policy(ies).

### orders

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `seller_id` | `uuid NOT NULL` |
| `order_number` | `text DEFAULT ''::text NOT NULL` |
| `status` | `text DEFAULT 'rascunho'::text NOT NULL` |
| `fulfillment_status` | `text DEFAULT 'unfulfilled'::text NOT NULL` |
| `client_id` | `text` |
| `client_name` | `text` |
| `client_email` | `text` |
| `client_phone` | `text` |
| `client_company` | `text` |
| `quote_id` | `uuid` |
| `subtotal` | `numeric DEFAULT 0` |
| `discount_amount` | `numeric DEFAULT 0` |
| `shipping_cost` | `numeric DEFAULT 0` |
| `total` | `numeric DEFAULT 0` |
| `notes` | `text` |
| `internal_notes` | `text` |
| `tracking_number` | `text` |
| `shipping_type` | `text` |
| `payment_terms` | `text` |
| `delivery_time` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `organization_id` | `uuid` |
| `version` | `integer DEFAULT 1 NOT NULL` |
| `shipping_carrier` | `text` |
| `shipping_delivery_forecast` | `timestamp with time zone` |
| `delivery_photo_url` | `text` |

**RLS:** 4 policy(ies).

### organization_members

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `organization_id` | `uuid NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `role` | `public.org_role DEFAULT 'member'::public.org_role NOT NULL` |
| `invited_by` | `uuid` |
| `joined_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### organizations

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `name` | `text NOT NULL` |
| `slug` | `text NOT NULL` |
| `logo_url` | `text` |
| `description` | `text` |
| `is_active` | `boolean DEFAULT true NOT NULL` |
| `settings` | `jsonb DEFAULT '{}'::jsonb` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 3 policy(ies).

### outbound_webhooks

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `name` | `text NOT NULL` |
| `url` | `text NOT NULL` |
| `secret_ref` | `text` |
| `events` | `text[] DEFAULT ARRAY[]::text[] NOT NULL` |
| `active` | `boolean DEFAULT true NOT NULL` |
| `retry_policy` | `jsonb DEFAULT jsonb_build_object('max_attempts', 3, 'backoff_seconds', ARRAY[5, 30, 120]) NOT NULL` |
| `description` | `text` |
| `created_by` | `uuid NOT NULL` |
| `last_triggered_at` | `timestamp with time zone` |
| `total_success` | `integer DEFAULT 0 NOT NULL` |
| `total_failure` | `integer DEFAULT 0 NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `consecutive_failures` | `integer DEFAULT 0 NOT NULL` |
| `auto_disabled_at` | `timestamp with time zone` |
| `auto_disabled_reason` | `text` |

**RLS:** 1 policy(ies).

### ownership_audit_reports

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `generated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `total_tables_scanned` | `integer DEFAULT 0 NOT NULL` |
| `total_issues_found` | `integer DEFAULT 0 NOT NULL` |
| `null_owner_count` | `integer DEFAULT 0 NOT NULL` |
| `missing_user_count` | `integer DEFAULT 0 NOT NULL` |
| `details` | `jsonb DEFAULT '[]'::jsonb NOT NULL` |
| `triggered_by` | `text DEFAULT 'cron'::text NOT NULL` |
| `duration_ms` | `integer` |
| `rls_coverage` | `jsonb DEFAULT '[]'::jsonb NOT NULL` |
| `rls_gaps_count` | `integer DEFAULT 0 NOT NULL` |

**RLS:** 3 policy(ies).

### ownership_repair_logs

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `report_id` | `uuid` |
| `table_name` | `text NOT NULL` |
| `owner_column` | `text NOT NULL` |
| `issue_type` | `text NOT NULL` |
| `action` | `text NOT NULL` |
| `rows_affected` | `integer DEFAULT 0 NOT NULL` |
| `dry_run` | `boolean DEFAULT true NOT NULL` |
| `triggered_by` | `uuid` |
| `triggered_by_label` | `text` |
| `notes` | `text` |
| `error_message` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### pa_budget_adjustments

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `pa_budget_id` | `uuid NOT NULL` |
| `pa_id` | `uuid NOT NULL` |
| `ano` | `integer NOT NULL` |
| `mes` | `integer NOT NULL` |
| `campo` | `text NOT NULL` |
| `valor_anterior` | `numeric(14,2)` |
| `valor_novo` | `numeric(14,2)` |
| `actor_id` | `uuid` |
| `observacoes` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 2 policy(ies).

### pa_budget_allocations

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `order_id` | `uuid NOT NULL` |
| `cost_center_id` | `uuid` |
| `valor` | `numeric(14,2) NOT NULL` |
| `percentual` | `numeric(5,2) NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### pa_budget_entries

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `pa_budget_id` | `uuid NOT NULL` |
| `pa_id` | `uuid NOT NULL` |
| `competencia_ano` | `integer NOT NULL` |
| `competencia_mes` | `integer NOT NULL` |
| `cost_center_id` | `uuid` |
| `tipo` | `text NOT NULL` |
| `estado` | `text NOT NULL` |
| `valor` | `numeric(14,2) NOT NULL` |
| `order_id` | `uuid` |
| `motivo` | `text` |
| `actor_id` | `uuid` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 2 policy(ies).

### pa_budgets

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `pa_id` | `uuid NOT NULL` |
| `ano` | `integer NOT NULL` |
| `mes` | `integer NOT NULL` |
| `verba_total` | `numeric(14,2) DEFAULT 0 NOT NULL` |
| `verba_consumida` | `numeric(14,2) DEFAULT 0 NOT NULL` |
| `limite_alcada` | `numeric(14,2)` |
| `observacoes` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `verba_planejada` | `numeric(14,2) DEFAULT 0 NOT NULL` |
| `verba_reservada` | `numeric(14,2) DEFAULT 0 NOT NULL` |
| `verba_comprometida` | `numeric(14,2) DEFAULT 0 NOT NULL` |
| `cost_center_id` | `uuid` |
| `fechada_em` | `timestamp with time zone` |
| `fechada_por` | `uuid` |

**RLS:** 9 policy(ies).

### pa_category_thresholds

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `pa_id` | `uuid` |
| `category_id` | `integer` |
| `limite_alcada` | `numeric(12,2) NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now()` |

**RLS:** 4 policy(ies).

### pa_notification_settings

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `pa_id` | `uuid NOT NULL` |
| `channel` | `text NOT NULL` |
| `webhook_url` | `text` |
| `recipient_email` | `text` |
| `is_active` | `boolean DEFAULT true` |
| `created_at` | `timestamp with time zone DEFAULT now()` |

**RLS:** 6 policy(ies).

### pa_singularidades

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `name` | `text NOT NULL` |
| `code` | `text` |
| `is_active` | `boolean DEFAULT true` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `central_id` | `uuid` |

**RLS:** 4 policy(ies).

### password_reset_requests

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `email` | `text NOT NULL` |
| `user_id` | `uuid` |
| `status` | `text DEFAULT 'pending'::text NOT NULL` |
| `requested_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `reviewed_at` | `timestamp with time zone` |
| `reviewed_by` | `uuid` |
| `reviewer_notes` | `text` |

**RLS:** 4 policy(ies).

### permissions

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `code` | `text NOT NULL` |
| `name` | `text NOT NULL` |
| `description` | `text` |
| `category` | `text DEFAULT 'geral'::text NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### personalization_simulations

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `seller_id` | `uuid NOT NULL` |
| `client_id` | `text` |
| `product_id` | `text` |
| `product_name` | `text NOT NULL` |
| `product_sku` | `text` |
| `quantity` | `integer DEFAULT 1 NOT NULL` |
| `product_unit_price` | `numeric DEFAULT 0 NOT NULL` |
| `simulation_data` | `jsonb DEFAULT '[]'::jsonb NOT NULL` |
| `notes` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### pontos_atendimento

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `singular_id` | `uuid` |
| `name` | `text NOT NULL` |
| `code` | `text` |
| `address` | `text` |
| `city` | `text` |
| `state` | `text` |
| `is_active` | `boolean DEFAULT true` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### portfolio_items

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `title` | `text NOT NULL` |
| `description` | `text` |
| `image_url` | `text` |
| `client_name` | `text` |
| `category` | `text` |
| `link_url` | `text` |
| `sort_order` | `integer DEFAULT 0` |
| `is_active` | `boolean DEFAULT true` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### postos_atendimento

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `cooperativa_id` | `uuid NOT NULL` |
| `nome` | `text NOT NULL` |
| `codigo` | `text NOT NULL` |
| `endereco` | `text` |
| `cidade` | `text` |
| `uf` | `text` |
| `responsavel_user_id` | `uuid` |
| `is_active` | `boolean DEFAULT true NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### pre_login_ip_checks

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `email_normalizado` | `text NOT NULL` |
| `ip` | `text` |
| `allowed` | `boolean NOT NULL` |
| `reason` | `text NOT NULL` |
| `checked_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### price_history

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `product_id` | `text NOT NULL` |
| `variant_id` | `text` |
| `price` | `numeric(12,2) NOT NULL` |
| `recorded_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### product_categories

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `parent_id` | `uuid` |
| `name` | `text NOT NULL` |
| `slug` | `text NOT NULL` |
| `description` | `text` |
| `icon_url` | `text` |
| `is_active` | `boolean DEFAULT true` |
| `sort_order` | `integer DEFAULT 0` |
| `created_at` | `timestamp with time zone DEFAULT now()` |
| `updated_at` | `timestamp with time zone DEFAULT now()` |
| `deleted_at` | `timestamp with time zone` |

**RLS:** 5 policy(ies).

### product_component_location_techniques

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `component_location_id` | `uuid NOT NULL` |
| `technique_id` | `text NOT NULL` |
| `composed_code` | `text NOT NULL` |
| `max_colors` | `integer` |
| `is_default` | `boolean DEFAULT false NOT NULL` |
| `is_active` | `boolean DEFAULT true NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### product_component_locations

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `component_id` | `uuid NOT NULL` |
| `location_code` | `text NOT NULL` |
| `location_name` | `text NOT NULL` |
| `description` | `text` |
| `max_width_cm` | `numeric(6,2)` |
| `max_height_cm` | `numeric(6,2)` |
| `is_active` | `boolean DEFAULT true NOT NULL` |
| `sort_order` | `integer DEFAULT 0` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `deleted_at` | `timestamp with time zone` |
| `max_area_cm2` | `numeric(10,2)` |
| `area_image_url` | `text` |

**RLS:** 4 policy(ies).

### product_components

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `product_id` | `text NOT NULL` |
| `component_code` | `text NOT NULL` |
| `component_name` | `text NOT NULL` |
| `is_personalizable` | `boolean DEFAULT true NOT NULL` |
| `is_active` | `boolean DEFAULT true NOT NULL` |
| `sort_order` | `integer DEFAULT 0` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `deleted_at` | `timestamp with time zone` |

**RLS:** 4 policy(ies).

### product_group_components

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `product_group_id` | `uuid NOT NULL` |
| `component_code` | `text NOT NULL` |
| `component_name` | `text NOT NULL` |
| `is_personalizable` | `boolean DEFAULT true NOT NULL` |
| `is_active` | `boolean DEFAULT true NOT NULL` |
| `sort_order` | `integer DEFAULT 0 NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### product_group_location_techniques

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `group_location_id` | `uuid NOT NULL` |
| `technique_id` | `text NOT NULL` |
| `technique_code` | `text NOT NULL` |
| `max_colors` | `integer` |
| `is_default` | `boolean DEFAULT false NOT NULL` |
| `is_active` | `boolean DEFAULT true NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### product_group_locations

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `group_component_id` | `uuid NOT NULL` |
| `location_code` | `text NOT NULL` |
| `location_name` | `text NOT NULL` |
| `max_width_cm` | `numeric(10,2)` |
| `max_height_cm` | `numeric(10,2)` |
| `max_area_cm2` | `numeric(10,2)` |
| `area_image_url` | `text` |
| `is_active` | `boolean DEFAULT true NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### product_group_members

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `product_group_id` | `uuid NOT NULL` |
| `product_id` | `text NOT NULL` |
| `use_group_rules` | `boolean DEFAULT true NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### product_groups

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `group_code` | `text NOT NULL` |
| `group_name` | `text NOT NULL` |
| `description` | `text` |
| `is_active` | `boolean DEFAULT true NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `deleted_at` | `timestamp with time zone` |

**RLS:** 4 policy(ies).

### product_price_freshness_overrides

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `product_id` | `text NOT NULL` |
| `threshold_days` | `integer NOT NULL` |
| `updated_by` | `uuid` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### product_sync_logs

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `source` | `text NOT NULL` |
| `status` | `text DEFAULT 'pending'::text NOT NULL` |
| `records_processed` | `integer DEFAULT 0 NOT NULL` |
| `records_inserted` | `integer DEFAULT 0 NOT NULL` |
| `records_updated` | `integer DEFAULT 0 NOT NULL` |
| `records_failed` | `integer DEFAULT 0 NOT NULL` |
| `duration_ms` | `integer` |
| `payload` | `jsonb` |
| `error_message` | `text` |
| `triggered_by` | `uuid` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 2 policy(ies).

### product_views

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `product_id` | `text` |
| `product_sku` | `text` |
| `product_name` | `text` |
| `seller_id` | `uuid` |
| `view_type` | `text DEFAULT 'detail'::text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 2 policy(ies).

### profiles

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `email` | `text` |
| `full_name` | `text` |
| `role` | `text DEFAULT 'vendedor'::text` |
| `avatar_url` | `text` |
| `phone` | `text` |
| `department` | `text` |
| `is_active` | `boolean DEFAULT true` |
| `last_login_at` | `timestamp with time zone` |
| `preferences` | `jsonb DEFAULT '{}'::jsonb` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `cooperativa_id` | `uuid` |
| `pa_id` | `uuid` |
| `approval_threshold` | `numeric DEFAULT 5000` |
| `quote_preferences` | `jsonb DEFAULT '{"showPhotos": true, "showPrices": true, "showTotals": true}'::jsonb` |
| `deleted_at` | `timestamp with time zone` |
| `singular_id` | `uuid` |
| `carteira_id` | `uuid` |

**RLS:** 3 policy(ies).

### public_token_failures

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `resource_type` | `text NOT NULL` |
| `resource_id` | `text` |
| `attempted_token` | `text` |
| `ip_address` | `text` |
| `user_agent` | `text` |
| `reason` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 2 policy(ies).

### push_subscriptions

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid` |
| `endpoint` | `text NOT NULL` |
| `p256dh` | `text NOT NULL` |
| `auth` | `text NOT NULL` |
| `user_agent` | `text` |
| `device_type` | `text` |
| `is_active` | `boolean DEFAULT true` |
| `last_used_at` | `timestamp with time zone` |
| `created_at` | `timestamp with time zone DEFAULT now()` |

**RLS:** 1 policy(ies).

### qa_block_monitor_runs

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `ran_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `trigger` | `text NOT NULL` |
| `triggered_by` | `uuid` |
| `blocks` | `jsonb DEFAULT '[]'::jsonb NOT NULL` |
| `blocks_count` | `integer DEFAULT 0 NOT NULL` |

**RLS:** 1 policy(ies).

### qa_release_evidences

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `release_id` | `uuid` |
| `file_url` | `text NOT NULL` |
| `file_name` | `text NOT NULL` |
| `file_type` | `text` |
| `description` | `text` |
| `uploaded_by` | `uuid` |
| `created_at` | `timestamp with time zone DEFAULT now()` |

**RLS:** 4 policy(ies).

### qa_releases

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `version_tag` | `text NOT NULL` |
| `description` | `text` |
| `status` | `text DEFAULT 'pending'::text` |
| `created_at` | `timestamp with time zone DEFAULT now()` |
| `updated_at` | `timestamp with time zone DEFAULT now()` |
| `approved_by` | `uuid` |
| `approved_at` | `timestamp with time zone` |

**RLS:** 4 policy(ies).

### qa_rls_audits

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `audited_at` | `timestamp with time zone DEFAULT now()` |
| `tables_total` | `integer NOT NULL` |
| `tables_with_rls` | `integer NOT NULL` |
| `tables_missing_rls` | `text[] DEFAULT '{}'::text[]` |
| `tables_permissive_rls` | `text[] DEFAULT '{}'::text[]` |
| `score` | `numeric(5,2) NOT NULL` |
| `metadata` | `jsonb DEFAULT '{}'::jsonb` |

**RLS:** 1 policy(ies).

### qa_run_steps

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `run_id` | `uuid` |
| `step_name` | `text NOT NULL` |
| `status` | `text NOT NULL` |
| `observations` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now()` |

**RLS:** 4 policy(ies).

### qa_runs

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `started_at` | `timestamp with time zone DEFAULT now()` |
| `finished_at` | `timestamp with time zone` |
| `status` | `text DEFAULT 'running'::text NOT NULL` |
| `persona` | `text` |
| `scenario` | `text` |
| `report` | `jsonb DEFAULT '{}'::jsonb` |
| `error` | `text` |
| `executed_by` | `uuid` |

**RLS:** 2 policy(ies).

### query_telemetry

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `operation` | `text NOT NULL` |
| `table_name` | `text` |
| `rpc_name` | `text` |
| `duration_ms` | `integer NOT NULL` |
| `record_count` | `integer` |
| `query_limit` | `integer` |
| `query_offset` | `integer` |
| `count_mode` | `text` |
| `severity` | `text DEFAULT 'slow'::text NOT NULL` |
| `error_message` | `text` |
| `user_id` | `uuid` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `error_kind` | `text` |
| `retry_count` | `integer DEFAULT 0 NOT NULL` |
| `cache_hit` | `boolean DEFAULT false NOT NULL` |
| `is_cold_start` | `boolean DEFAULT false NOT NULL` |
| `is_503` | `boolean DEFAULT false NOT NULL` |
| `error_code` | `text` |
| `is_rls_violation` | `boolean DEFAULT false` |
| `rls_blocked_count` | `integer DEFAULT 0` |
| `request_id` | `text` |
| `trace_id` | `text` |

**RLS:** 3 policy(ies).

### quote_approval_evidence_keys

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `vault_secret_name` | `text NOT NULL` |
| `is_active` | `boolean DEFAULT false NOT NULL` |
| `activated_at` | `timestamp with time zone DEFAULT clock_timestamp() NOT NULL` |
| `retired_at` | `timestamp with time zone` |

**RLS:** 1 policy(ies).

### quote_approval_tokens

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `quote_id` | `text NOT NULL` |
| `token` | `text DEFAULT encode(extensions.gen_random_bytes(32), 'hex'::text) NOT NULL` |
| `seller_id` | `uuid NOT NULL` |
| `client_name` | `text` |
| `client_email` | `text` |
| `status` | `text DEFAULT 'active'::text NOT NULL` |
| `expires_at` | `timestamp with time zone DEFAULT (now() + '30 days'::interval)` |
| `viewed_at` | `timestamp with time zone` |
| `responded_at` | `timestamp with time zone` |
| `response` | `text` |
| `response_notes` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `signer_name` | `text` |
| `signer_document` | `text` |
| `signer_ip` | `text` |
| `signer_user_agent` | `text` |
| `signature_hash` | `text` |
| `signed_at` | `timestamp with time zone` |
| `signature_data_url` | `text` |
| `signature_evidence` | `jsonb` |
| `signature_key_id` | `uuid` |
| `signature_algorithm` | `text` |

**RLS:** 4 policy(ies).

### quote_audit_logs

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `quote_id` | `uuid` |
| `user_id` | `uuid` |
| `action` | `text NOT NULL` |
| `ip_address` | `text` |
| `user_agent` | `text` |
| `metadata` | `jsonb DEFAULT '{}'::jsonb` |
| `created_at` | `timestamp with time zone DEFAULT now()` |

**RLS:** 1 policy(ies).

### quote_comments

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `quote_id` | `text NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `parent_id` | `uuid` |
| `content` | `text NOT NULL` |
| `is_edited` | `boolean DEFAULT false NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### quote_consolidations

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `consolidated_by` | `uuid` |
| `singular_id` | `uuid` |
| `status` | `text DEFAULT 'pending'::text` |
| `notes` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now()` |
| `updated_at` | `timestamp with time zone DEFAULT now()` |

**RLS:** 1 policy(ies).

### quote_history

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `quote_id` | `uuid NOT NULL` |
| `user_id` | `uuid` |
| `action` | `text NOT NULL` |
| `description` | `text` |
| `field_changed` | `text` |
| `old_value` | `text` |
| `new_value` | `text` |
| `metadata` | `jsonb DEFAULT '{}'::jsonb` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### quote_item_personalizations

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `quote_item_id` | `uuid NOT NULL` |
| `technique_id` | `text` |
| `technique_name` | `text` |
| `colors_count` | `integer DEFAULT 1` |
| `positions_count` | `integer DEFAULT 1` |
| `area_cm2` | `numeric` |
| `width_cm` | `numeric` |
| `height_cm` | `numeric` |
| `personalized_quantity` | `integer` |
| `setup_cost` | `numeric DEFAULT 0` |
| `unit_cost` | `numeric DEFAULT 0` |
| `total_cost` | `numeric DEFAULT 0` |
| `notes` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `catalog_checked_at` | `timestamp with time zone` |

**RLS:** 4 policy(ies).

### quote_items

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `quote_id` | `uuid NOT NULL` |
| `product_id` | `text` |
| `product_name` | `text NOT NULL` |
| `product_sku` | `text` |
| `product_image_url` | `text` |
| `quantity` | `integer DEFAULT 1 NOT NULL` |
| `unit_price` | `numeric DEFAULT 0 NOT NULL` |
| `subtotal` | `numeric` |
| `color_name` | `text` |
| `color_hex` | `text` |
| `notes` | `text` |
| `sort_order` | `integer DEFAULT 0` |
| `display_order` | `integer` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `kit_group_id` | `text` |
| `kit_name` | `text` |
| `size_code` | `text` |
| `gender` | `text` |
| `price_confirmed_at` | `timestamp with time zone` |
| `unit_cost` | `numeric DEFAULT 0` |
| `source_variant_id` | `text` |
| `source_variant_sku` | `text` |
| `catalog_checked_at` | `timestamp with time zone` |
| `catalog_available_stock` | `integer` |
| `catalog_minimum_quantity` | `integer` |
| `catalog_valid_until` | `timestamp with time zone` |
| `historical_unit_price` | `numeric(14,4)` |
| `price_changed` | `boolean DEFAULT false NOT NULL` |
| `catalog_stock_is_reserved` | `boolean DEFAULT false NOT NULL` |

**RLS:** 4 policy(ies).

### quote_save_idempotency

| Coluna | Tipo |
|--------|------|
| `actor_id` | `uuid NOT NULL` |
| `idempotency_key` | `uuid NOT NULL` |
| `payload_hash` | `text NOT NULL` |
| `quote_id` | `uuid NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 2 policy(ies).

### quote_templates

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `seller_id` | `uuid NOT NULL` |
| `name` | `text NOT NULL` |
| `description` | `text` |
| `is_default` | `boolean DEFAULT false` |
| `template_data` | `jsonb DEFAULT '{}'::jsonb` |
| `items_data` | `jsonb DEFAULT '[]'::jsonb` |
| `discount_percent` | `numeric DEFAULT 0` |
| `discount_amount` | `numeric DEFAULT 0` |
| `notes` | `text` |
| `internal_notes` | `text` |
| `payment_terms` | `text` |
| `delivery_time` | `text` |
| `validity_days` | `integer DEFAULT 30` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `category` | `text` |
| `is_public` | `boolean DEFAULT false` |
| `created_by` | `uuid` |

**RLS:** 4 policy(ies).

### quotes

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `quote_number` | `text DEFAULT ''::text NOT NULL` |
| `client_id` | `text` |
| `client_name` | `text` |
| `client_email` | `text` |
| `client_phone` | `text` |
| `client_company` | `text` |
| `client_cnpj` | `text` |
| `seller_id` | `uuid NOT NULL` |
| `status` | `text DEFAULT 'draft'::text NOT NULL` |
| `subtotal` | `numeric DEFAULT 0 NOT NULL` |
| `discount_percent` | `numeric DEFAULT 0 NOT NULL` |
| `discount_amount` | `numeric DEFAULT 0 NOT NULL` |
| `total` | `numeric DEFAULT 0 NOT NULL` |
| `notes` | `text` |
| `payment_terms` | `text` |
| `delivery_time` | `text` |
| `shipping_type` | `text` |
| `shipping_cost` | `numeric DEFAULT 0` |
| `internal_notes` | `text` |
| `valid_until` | `timestamp with time zone` |
| `bitrix_deal_id` | `text` |
| `bitrix_quote_id` | `text` |
| `synced_to_bitrix` | `boolean DEFAULT false` |
| `synced_at` | `timestamp with time zone` |
| `client_response` | `text` |
| `client_response_at` | `timestamp with time zone` |
| `client_response_notes` | `text` |
| `sent_at` | `timestamp with time zone` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `version` | `integer DEFAULT 1 NOT NULL` |
| `parent_quote_id` | `uuid` |
| `is_latest_version` | `boolean DEFAULT true NOT NULL` |
| `organization_id` | `uuid` |
| `negotiation_markup_percent` | `numeric(5,2) DEFAULT 0 NOT NULL` |
| `real_subtotal` | `numeric(12,2)` |
| `real_discount_percent` | `numeric(5,2)` |
| `approved_by` | `uuid` |
| `approved_at` | `timestamp with time zone` |
| `rejection_notes` | `text` |
| `pa_id` | `uuid` |
| `singular_id` | `uuid` |
| `consolidation_id` | `uuid` |
| `suggested_modifications` | `jsonb` |
| `approved_pdf_url` | `text` |
| `tags` | `text[] DEFAULT '{}'::text[]` |
| `total_cost` | `numeric DEFAULT 0` |
| `row_version` | `integer DEFAULT 1 NOT NULL` |
| `deleted_at` | `timestamp with time zone` |
| `is_active` | `boolean DEFAULT true` |
| `reorder_source_order_id` | `uuid` |
| `reorder_source_quote_id` | `uuid` |
| `catalog_revalidated_at` | `timestamp with time zone` |
| `catalog_valid_until` | `timestamp with time zone` |
| `catalog_stock_is_reserved` | `boolean DEFAULT false NOT NULL` |
| `reorder_price_changed_items` | `integer DEFAULT 0 NOT NULL` |
| `taxes_included` | `text[] DEFAULT '{}'::text[] NOT NULL` |
| `taxes_pending` | `text[] DEFAULT '{}'::text[] NOT NULL` |
| `tax_note` | `text` |
| `bitrix_sync_status` | `text DEFAULT 'pending'::text NOT NULL` |
| `bitrix_sync_attempts` | `integer DEFAULT 0 NOT NULL` |
| `bitrix_sync_last_error` | `text` |
| `bitrix_sync_next_retry_at` | `timestamp with time zone` |

**RLS:** 4 policy(ies).

### request_rate_limits

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `identifier` | `text NOT NULL` |
| `endpoint` | `text NOT NULL` |
| `request_count` | `integer DEFAULT 1 NOT NULL` |
| `window_start` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `blocked_until` | `timestamp with time zone` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 2 policy(ies).

### rls_denial_log

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `user_email` | `text` |
| `user_role` | `text` |
| `table_name` | `text NOT NULL` |
| `operation` | `text NOT NULL` |
| `endpoint` | `text` |
| `query_summary` | `text` |
| `target_id` | `uuid` |
| `target_seller_id` | `uuid` |
| `policy_hint` | `text` |
| `error_code` | `text` |
| `error_message` | `text` |
| `user_agent` | `text` |
| `ip_address` | `inet` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### role_migration_batches

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `label` | `text NOT NULL` |
| `reason` | `text NOT NULL` |
| `initiated_by` | `uuid NOT NULL` |
| `dry_run` | `boolean DEFAULT false NOT NULL` |
| `status` | `public.role_migration_status DEFAULT 'pending'::public.role_migration_status NOT NULL` |
| `total_items` | `integer DEFAULT 0 NOT NULL` |
| `success_count` | `integer DEFAULT 0 NOT NULL` |
| `failed_count` | `integer DEFAULT 0 NOT NULL` |
| `skipped_count` | `integer DEFAULT 0 NOT NULL` |
| `started_at` | `timestamp with time zone` |
| `finished_at` | `timestamp with time zone` |
| `duration_ms` | `integer` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### role_migration_items

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `batch_id` | `uuid NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `user_email` | `text` |
| `from_role` | `public.app_role` |
| `to_role` | `public.app_role NOT NULL` |
| `operation` | `text NOT NULL` |
| `status` | `public.role_migration_item_status DEFAULT 'pending'::public.role_migration_item_status NOT NULL` |
| `error_message` | `text` |
| `duration_ms` | `integer` |
| `processed_at` | `timestamp with time zone` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### role_permissions

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `role` | `public.app_role NOT NULL` |
| `permission_code` | `text NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### sales_goals

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `goal_type` | `text DEFAULT 'monthly'::text NOT NULL` |
| `target_value` | `numeric DEFAULT 0 NOT NULL` |
| `current_value` | `numeric DEFAULT 0 NOT NULL` |
| `target_quotes` | `integer DEFAULT 0` |
| `current_quotes` | `integer DEFAULT 0` |
| `target_conversions` | `integer DEFAULT 0` |
| `current_conversions` | `integer DEFAULT 0` |
| `start_date` | `date NOT NULL` |
| `end_date` | `date NOT NULL` |
| `is_achieved` | `boolean DEFAULT false` |
| `achieved_at` | `timestamp with time zone` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### saved_filters

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `name` | `text NOT NULL` |
| `description` | `text` |
| `filters` | `jsonb DEFAULT '{}'::jsonb NOT NULL` |
| `context` | `text DEFAULT 'catalog'::text NOT NULL` |
| `is_default` | `boolean DEFAULT false NOT NULL` |
| `icon` | `text` |
| `color` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### saved_trends_views

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `name` | `text NOT NULL` |
| `filters` | `jsonb DEFAULT '{}'::jsonb NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### scheduled_exports

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `entity_type` | `text NOT NULL` |
| `export_type` | `text NOT NULL` |
| `filters` | `jsonb` |
| `frequency` | `text NOT NULL` |
| `last_run_at` | `timestamp with time zone` |
| `next_run_at` | `timestamp with time zone` |
| `is_active` | `boolean DEFAULT true` |
| `created_at` | `timestamp with time zone DEFAULT now()` |
| `updated_at` | `timestamp with time zone DEFAULT now()` |

**RLS:** 1 policy(ies).

### scheduled_notifications

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid` |
| `channel` | `text NOT NULL` |
| `template_id` | `text` |
| `payload` | `jsonb NOT NULL` |
| `scheduled_for` | `timestamp with time zone NOT NULL` |
| `status` | `text DEFAULT 'scheduled'::text` |
| `retry_count` | `integer DEFAULT 0` |
| `last_attempt` | `timestamp with time zone` |
| `error_message` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now()` |
| `lease_token` | `uuid` |
| `lease_expires_at` | `timestamp with time zone` |
| `error_code` | `text` |
| `provider_response` | `jsonb` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### scheduled_reports

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `report_type` | `text DEFAULT 'sales'::text NOT NULL` |
| `frequency` | `text DEFAULT 'weekly'::text NOT NULL` |
| `email_to` | `text NOT NULL` |
| `report_name` | `text DEFAULT 'Relatório'::text NOT NULL` |
| `filters` | `jsonb DEFAULT '{}'::jsonb` |
| `is_active` | `boolean DEFAULT true NOT NULL` |
| `last_sent_at` | `timestamp with time zone` |
| `next_run_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### search_analytics

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid` |
| `search_term` | `text NOT NULL` |
| `results_count` | `integer DEFAULT 0 NOT NULL` |
| `search_context` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `seller_id` | `uuid` |
| `filters_used` | `jsonb` |

**RLS:** 2 policy(ies).

### secret_rotation_log

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `secret_name` | `text NOT NULL` |
| `rotated_by` | `uuid NOT NULL` |
| `rotated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `previous_suffix` | `text` |
| `new_suffix` | `text` |
| `notes` | `text` |
| `action_type` | `text DEFAULT 'rotate'::text NOT NULL` |

**RLS:** 2 policy(ies).

### seller_bitrix_map

| Coluna | Tipo |
|--------|------|
| `email` | `text NOT NULL` |
| `bitrix_seller_id` | `integer NOT NULL` |
| `ativo` | `boolean DEFAULT true NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_by` | `uuid` |
| `color_hex` | `text` |

**RLS:** 4 policy(ies).

### seller_cart_items

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `cart_id` | `uuid NOT NULL` |
| `product_id` | `text NOT NULL` |
| `product_name` | `text NOT NULL` |
| `product_sku` | `text` |
| `product_image_url` | `text` |
| `product_price` | `numeric DEFAULT 0 NOT NULL` |
| `quantity` | `integer DEFAULT 1 NOT NULL` |
| `color_name` | `text` |
| `color_hex` | `text` |
| `notes` | `text` |
| `sort_order` | `integer` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### seller_carts

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `seller_id` | `uuid NOT NULL` |
| `company_id` | `text NOT NULL` |
| `company_name` | `text NOT NULL` |
| `company_location` | `text` |
| `company_logo_url` | `text` |
| `notes` | `text` |
| `status` | `text DEFAULT 'novo'::text NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### seller_discount_limits

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `max_discount_percent` | `numeric DEFAULT 5 NOT NULL` |
| `set_by` | `uuid NOT NULL` |
| `notes` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### sensitive_access_logs

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid` |
| `table_name` | `text NOT NULL` |
| `record_id` | `uuid` |
| `columns_accessed` | `text[]` |
| `access_time` | `timestamp with time zone DEFAULT now()` |
| `client_ip` | `text` |

**RLS:** 1 policy(ies).

### sicoob_approval_delegations

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `delegator_id` | `uuid NOT NULL` |
| `delegate_id` | `uuid NOT NULL` |
| `cooperative_id` | `uuid NOT NULL` |
| `pa_id` | `uuid` |
| `competencies` | `text[] NOT NULL` |
| `starts_at` | `timestamp with time zone NOT NULL` |
| `ends_at` | `timestamp with time zone NOT NULL` |
| `reason` | `text NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT clock_timestamp() NOT NULL` |
| `revoked_at` | `timestamp with time zone` |
| `revoked_by` | `uuid` |
| `revocation_reason` | `text` |

**RLS:** 1 policy(ies).

### sicoob_approval_deliveries

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `request_id` | `uuid NOT NULL` |
| `setting_id` | `uuid` |
| `channel` | `text NOT NULL` |
| `destination` | `text NOT NULL` |
| `payload` | `jsonb NOT NULL` |
| `state` | `text DEFAULT 'pending'::text NOT NULL` |
| `attempts` | `integer DEFAULT 0 NOT NULL` |
| `available_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `lease_token` | `uuid` |
| `lease_expires_at` | `timestamp with time zone` |
| `last_error_code` | `text` |
| `provider_id` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `delivered_at` | `timestamp with time zone` |
| `event_kind` | `text DEFAULT 'request_created'::text NOT NULL` |
| `generation` | `integer DEFAULT 1 NOT NULL` |
| `supersedes_delivery_id` | `uuid` |
| `reconciliation` | `jsonb` |

**RLS:** 1 policy(ies).

### sicoob_approval_delivery_archive

| Coluna | Tipo |
|--------|------|
| `archive_id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `delivery_id` | `uuid NOT NULL` |
| `delivery_record` | `jsonb NOT NULL` |
| `retention_reason` | `text NOT NULL` |
| `archived_at` | `timestamp with time zone DEFAULT clock_timestamp() NOT NULL` |

**RLS:** 1 policy(ies).

### sicoob_approval_policies

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `cooperative_id` | `uuid` |
| `version` | `text NOT NULL` |
| `effective_from` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `effective_until` | `timestamp with time zone` |
| `is_active` | `boolean DEFAULT true NOT NULL` |
| `forbid_self_approval` | `boolean DEFAULT true NOT NULL` |
| `require_active_membership` | `boolean DEFAULT true NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### sicoob_approval_requests

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `order_id` | `uuid NOT NULL` |
| `requester_id` | `uuid NOT NULL` |
| `approver_id` | `uuid` |
| `status` | `text DEFAULT 'pending'::text NOT NULL` |
| `request_reason` | `text` |
| `rejection_reason` | `text` |
| `amount_at_request` | `numeric(15,2) NOT NULL` |
| `threshold_at_request` | `numeric(15,2) NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `metadata` | `jsonb DEFAULT '{}'::jsonb` |
| `approval_delegation_id` | `uuid` |
| `authority_delegator_id` | `uuid` |

**RLS:** 3 policy(ies).

### sicoob_approval_worker_dispatches

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `request_id` | `bigint NOT NULL` |
| `state` | `text DEFAULT 'queued'::text NOT NULL` |
| `status_code` | `integer` |
| `error_message` | `text` |
| `requested_at` | `timestamp with time zone DEFAULT clock_timestamp() NOT NULL` |
| `completed_at` | `timestamp with time zone` |

**RLS:** 1 policy(ies).

### sicoob_brand_competences

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `cooperative_id` | `uuid` |
| `granted_by` | `uuid NOT NULL` |
| `granted_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `revoked_at` | `timestamp with time zone` |
| `revoked_by` | `uuid` |
| `revocation_reason` | `text` |

**RLS:** 1 policy(ies).

### sicoob_campaigns

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `cooperativa_id` | `uuid NOT NULL` |
| `pa_id` | `uuid` |
| `cost_center_id` | `uuid` |
| `responsavel_id` | `uuid` |
| `nome` | `text NOT NULL` |
| `objetivo` | `text` |
| `publico_alvo` | `text` |
| `data_evento` | `date NOT NULL` |
| `data_limite_recebimento` | `date` |
| `verba_total` | `numeric(14,2) DEFAULT 0 NOT NULL` |
| `prazo_preparo_dias` | `integer` |
| `status` | `text DEFAULT 'rascunho'::text NOT NULL` |
| `created_by` | `uuid` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 2 policy(ies).

### sicoob_centrais

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `name` | `text NOT NULL` |
| `code` | `text` |
| `region` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now()` |
| `updated_at` | `timestamp with time zone DEFAULT now()` |
| `logo_url` | `text` |
| `primary_color` | `text DEFAULT '#003641'::text` |

**RLS:** 4 policy(ies).

### sicoob_delivery_allocations

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `destination_id` | `uuid NOT NULL` |
| `order_item_id` | `uuid NOT NULL` |
| `quantity` | `integer NOT NULL` |
| `received_quantity` | `integer DEFAULT 0 NOT NULL` |
| `damaged_quantity` | `integer DEFAULT 0 NOT NULL` |
| `missing_quantity` | `integer DEFAULT 0 NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### sicoob_delivery_destinations

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `consolidation_id` | `uuid NOT NULL` |
| `pa_id` | `uuid NOT NULL` |
| `destination_name` | `text NOT NULL` |
| `address_snapshot` | `jsonb NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### sicoob_delivery_receipt_events

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `idempotency_key` | `uuid NOT NULL` |
| `allocation_id` | `uuid NOT NULL` |
| `received_quantity` | `integer DEFAULT 0 NOT NULL` |
| `damaged_quantity` | `integer DEFAULT 0 NOT NULL` |
| `missing_quantity` | `integer DEFAULT 0 NOT NULL` |
| `notes` | `text` |
| `received_by` | `uuid NOT NULL` |
| `received_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### sicoob_document_registry

| Coluna | Tipo |
|--------|------|
| `id` | `uuid NOT NULL` |
| `order_id` | `uuid NOT NULL` |
| `purpose` | `text NOT NULL` |
| `quarantine_path` | `text NOT NULL` |
| `final_path` | `text NOT NULL` |
| `status` | `text NOT NULL` |
| `uploaded_by` | `uuid NOT NULL` |
| `sha256` | `text NOT NULL` |
| `detected_mime` | `text NOT NULL` |
| `byte_size` | `bigint NOT NULL` |
| `scanner_name` | `text NOT NULL` |
| `scanner_version` | `text` |
| `scan_evidence` | `jsonb NOT NULL` |
| `scanned_at` | `timestamp with time zone DEFAULT clock_timestamp() NOT NULL` |
| `linked_at` | `timestamp with time zone` |
| `linked_entity` | `text` |
| `linked_record_id` | `uuid` |
| `created_at` | `timestamp with time zone DEFAULT clock_timestamp() NOT NULL` |

**RLS:** 1 policy(ies).

### sicoob_invitation_events

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `invitation_id` | `uuid` |
| `cooperative_id` | `uuid NOT NULL` |
| `action` | `text NOT NULL` |
| `actor_id` | `uuid NOT NULL` |
| `target_user_id` | `uuid` |
| `details` | `jsonb DEFAULT '{}'::jsonb NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### sicoob_invitations

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `token_hash` | `bytea NOT NULL` |
| `email` | `text NOT NULL` |
| `cooperative_id` | `uuid NOT NULL` |
| `pa_id` | `uuid` |
| `role` | `public.app_role NOT NULL` |
| `status` | `text DEFAULT 'pending'::text NOT NULL` |
| `expires_at` | `timestamp with time zone NOT NULL` |
| `invited_by` | `uuid NOT NULL` |
| `accepted_by` | `uuid` |
| `accepted_at` | `timestamp with time zone` |
| `revoked_by` | `uuid` |
| `revoked_at` | `timestamp with time zone` |
| `access_revoked_by` | `uuid` |
| `access_revoked_at` | `timestamp with time zone` |
| `superseded_by` | `uuid` |
| `idempotency_key` | `uuid NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### sicoob_kit_quote_requests

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `actor_id` | `uuid NOT NULL` |
| `idempotency_key` | `text NOT NULL` |
| `payload_hash` | `text NOT NULL` |
| `quote_id` | `uuid NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### sicoob_manager_audit

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `manager_id` | `uuid NOT NULL` |
| `order_id` | `uuid NOT NULL` |
| `action` | `text NOT NULL` |
| `details` | `jsonb` |
| `ip_address` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now()` |

**RLS:** 1 policy(ies).

### sicoob_order_artwork_versions

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `order_id` | `uuid NOT NULL` |
| `version` | `integer NOT NULL` |
| `file_path` | `text NOT NULL` |
| `file_sha256` | `text NOT NULL` |
| `identity_snapshot` | `jsonb NOT NULL` |
| `status` | `text DEFAULT 'pending'::text NOT NULL` |
| `is_latest` | `boolean DEFAULT true NOT NULL` |
| `feedback` | `text` |
| `created_by` | `uuid NOT NULL` |
| `decided_by` | `uuid` |
| `decided_at` | `timestamp with time zone` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `sicoob_order_item_id` | `uuid` |
| `personalization_snapshot` | `jsonb` |
| `mockup_id` | `uuid` |

**RLS:** 1 policy(ies).

### sicoob_order_comments

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `order_id` | `uuid NOT NULL` |
| `parent_id` | `uuid` |
| `author_id` | `uuid NOT NULL` |
| `author_role` | `text` |
| `content` | `text NOT NULL` |
| `attachments` | `jsonb DEFAULT '[]'::jsonb` |
| `read_by` | `jsonb DEFAULT '[]'::jsonb` |
| `is_internal` | `boolean DEFAULT false NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `edited_at` | `timestamp with time zone` |

**RLS:** 5 policy(ies).

### sicoob_order_history

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `order_id` | `uuid` |
| `user_id` | `uuid` |
| `previous_status` | `text` |
| `new_status` | `text NOT NULL` |
| `comment` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 2 policy(ies).

### sicoob_order_incident_events

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `incident_id` | `uuid NOT NULL` |
| `from_status` | `text` |
| `to_status` | `text NOT NULL` |
| `solucao` | `text` |
| `note` | `text` |
| `actor_id` | `uuid` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### sicoob_order_incidents

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `order_id` | `uuid NOT NULL` |
| `order_item_id` | `uuid` |
| `protocol` | `text` |
| `categoria` | `text NOT NULL` |
| `status` | `text DEFAULT 'aberta'::text NOT NULL` |
| `descricao` | `text NOT NULL` |
| `evidencias` | `jsonb DEFAULT '[]'::jsonb NOT NULL` |
| `solucao` | `text` |
| `solucao_detalhe` | `text` |
| `aberto_por` | `uuid` |
| `resolvido_por` | `uuid` |
| `resolvido_em` | `timestamp with time zone` |
| `discordancia_motivo` | `text` |
| `reaberto_em` | `timestamp with time zone` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### sicoob_order_invoices

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `order_id` | `uuid NOT NULL` |
| `invoice_number` | `text NOT NULL` |
| `file_type` | `text NOT NULL` |
| `file_path` | `text NOT NULL` |
| `amount` | `numeric(14,2)` |
| `access_key` | `text` |
| `issued_at` | `date` |
| `created_by` | `uuid NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `document_id` | `uuid` |

**RLS:** 1 policy(ies).

### sicoob_order_item_destinations

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `order_item_id` | `uuid NOT NULL` |
| `pa_id` | `uuid NOT NULL` |
| `destination_name` | `text NOT NULL` |
| `address_snapshot` | `jsonb NOT NULL` |
| `quantity` | `integer NOT NULL` |
| `required_date` | `date` |
| `restrictions` | `text` |
| `created_by` | `uuid` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### sicoob_order_item_logs

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `order_id` | `uuid NOT NULL` |
| `item_id` | `uuid NOT NULL` |
| `user_id` | `uuid` |
| `action` | `text NOT NULL` |
| `old_data` | `jsonb` |
| `new_data` | `jsonb` |
| `created_at` | `timestamp with time zone DEFAULT now()` |

**RLS:** 1 policy(ies).

### sicoob_order_items

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `order_id` | `uuid` |
| `product_id` | `uuid` |
| `product_name` | `text NOT NULL` |
| `quantity` | `integer DEFAULT 1 NOT NULL` |
| `unit_price` | `numeric(12,2) NOT NULL` |
| `total_price` | `numeric(12,2) NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `product_image_url` | `text` |
| `product_sku` | `text` |
| `color_name` | `text` |
| `color_hex` | `text` |
| `variant_id` | `uuid` |
| `variant_sku` | `text` |
| `size_code` | `text` |
| `personalization_snapshot` | `jsonb` |
| `personalization_amount` | `numeric(14,2) DEFAULT 0 NOT NULL` |
| `line_total_amount` | `numeric(14,2) GENERATED ALWAYS AS (round((COALESCE(total_price, (0)::numeric) + personalization_amount), 2)) STORED` |

**RLS:** 1 policy(ies).

### sicoob_order_payments

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `order_id` | `uuid NOT NULL` |
| `invoice_id` | `uuid` |
| `installment_number` | `integer DEFAULT 1 NOT NULL` |
| `amount` | `numeric(14,2) NOT NULL` |
| `due_date` | `date NOT NULL` |
| `paid_at` | `timestamp with time zone` |
| `refunded_at` | `timestamp with time zone` |
| `refunded_by` | `uuid` |
| `refund_reason` | `text` |
| `payment_method` | `text` |
| `external_reference` | `text` |
| `status` | `text DEFAULT 'pending'::text NOT NULL` |
| `created_by` | `uuid NOT NULL` |
| `updated_by` | `uuid NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### sicoob_order_shipments

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `order_id` | `uuid NOT NULL` |
| `carrier_name` | `text` |
| `tracking_code` | `text` |
| `status` | `text DEFAULT 'pending'::text NOT NULL` |
| `estimated_delivery` | `date` |
| `actual_delivery_at` | `timestamp with time zone` |
| `delivery_photo_path` | `text` |
| `created_by` | `uuid NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `delivery_photo_uploaded_by` | `uuid` |
| `delivery_document_id` | `uuid` |

**RLS:** 1 policy(ies).

### sicoob_orders

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `cooperative_id` | `uuid` |
| `pa_id` | `uuid` |
| `created_by` | `uuid` |
| `status` | `text DEFAULT 'draft'::text NOT NULL` |
| `total_amount` | `numeric(12,2) DEFAULT 0` |
| `notes` | `text` |
| `delivery_address` | `text` |
| `tracking_code` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `approved_by` | `uuid` |
| `approved_at` | `timestamp with time zone` |
| `sla_deadline` | `timestamp with time zone` |
| `sla_status` | `text DEFAULT 'normal'::text` |
| `audit_remaining_budget` | `numeric(12,2)` |
| `is_pilot_order` | `boolean DEFAULT false` |
| `consolidation_id` | `uuid` |
| `order_number` | `text DEFAULT ('SIC-'::text \|\| upper("substring"((gen_random_uuid())::text, 1, 8))) NOT NULL` |
| `approval_policy_id` | `uuid` |
| `approval_policy_version` | `text` |
| `approval_policy_snapshot` | `jsonb` |
| `source_quote_id` | `uuid` |
| `source_quote_snapshot` | `jsonb` |
| `requires_artwork` | `boolean DEFAULT false NOT NULL` |
| `merchandise_amount` | `numeric(14,2) DEFAULT 0 NOT NULL` |
| `personalization_amount` | `numeric(14,2) DEFAULT 0 NOT NULL` |
| `negotiation_markup_amount` | `numeric(14,2) DEFAULT 0 NOT NULL` |
| `commercial_subtotal_amount` | `numeric(14,2) DEFAULT 0 NOT NULL` |
| `discount_amount` | `numeric(14,2) DEFAULT 0 NOT NULL` |
| `shipping_amount` | `numeric(14,2) DEFAULT 0 NOT NULL` |
| `pricing_formula_version` | `text DEFAULT 'legacy-v0'::text NOT NULL` |
| `cost_center_id` | `uuid` |
| `sla_closed_at` | `timestamp with time zone` |
| `sla_closed_status` | `text` |
| `sla_closed_outcome` | `text` |
| `campaign_id` | `uuid` |

**RLS:** 4 policy(ies).

### sicoob_performance_reports

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `executed_at` | `timestamp with time zone DEFAULT now()` |
| `role_tested` | `text NOT NULL` |
| `table_name` | `text NOT NULL` |
| `execution_plan` | `jsonb NOT NULL` |
| `total_time_ms` | `numeric` |
| `buffers_read` | `integer` |
| `buffers_hit` | `integer` |

**RLS:** 1 policy(ies).

### sicoob_quote_reorder_requests

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `actor_id` | `uuid NOT NULL` |
| `source_quote_id` | `uuid NOT NULL` |
| `idempotency_key` | `text NOT NULL` |
| `payload_hash` | `text NOT NULL` |
| `quote_id` | `uuid NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### sicoob_reorder_requests

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `actor_id` | `uuid NOT NULL` |
| `source_order_id` | `uuid NOT NULL` |
| `idempotency_key` | `text NOT NULL` |
| `payload_hash` | `text NOT NULL` |
| `quote_id` | `uuid NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### sicoob_rls_audit_logs

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `executed_at` | `timestamp with time zone DEFAULT now()` |
| `table_name` | `text NOT NULL` |
| `status` | `text NOT NULL` |
| `issue_details` | `text` |
| `resolved` | `boolean DEFAULT false` |

**RLS:** 1 policy(ies).

### sicoob_temas

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `name` | `text NOT NULL` |
| `description` | `text` |
| `icon_url` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now()` |

**RLS:** 1 policy(ies).

### simulator_wizard_drafts

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `title` | `text DEFAULT 'Rascunho'::text NOT NULL` |
| `product_data` | `jsonb DEFAULT '{}'::jsonb NOT NULL` |
| `quantity` | `integer DEFAULT 100 NOT NULL` |
| `personalizations` | `jsonb DEFAULT '[]'::jsonb NOT NULL` |
| `wizard_step` | `text DEFAULT 'product'::text NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### sincronizacoes_execucoes

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `fonte` | `text NOT NULL` |
| `alvo` | `text NOT NULL` |
| `iniciado_em` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `finalizado_em` | `timestamp with time zone` |
| `status` | `text DEFAULT 'em_andamento'::text NOT NULL` |
| `registros_lidos` | `integer DEFAULT 0 NOT NULL` |
| `registros_gravados` | `integer DEFAULT 0 NOT NULL` |
| `registros_desativados` | `integer DEFAULT 0 NOT NULL` |
| `erro` | `text` |

**RLS:** 1 policy(ies).

### singulares

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `name` | `text NOT NULL` |
| `code` | `text NOT NULL` |
| `address` | `text` |
| `phone` | `text` |
| `email` | `text` |
| `is_active` | `boolean DEFAULT true` |
| `created_at` | `timestamp with time zone DEFAULT now()` |
| `updated_at` | `timestamp with time zone DEFAULT now()` |

**RLS:** 1 policy(ies).

### step_up_audit_log

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid` |
| `action` | `public.step_up_action` |
| `target_ref` | `text` |
| `event_type` | `text NOT NULL` |
| `challenge_id` | `uuid` |
| `token_id` | `uuid` |
| `ip_address` | `inet` |
| `user_agent` | `text` |
| `metadata` | `jsonb DEFAULT '{}'::jsonb` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### step_up_challenges

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `action` | `public.step_up_action NOT NULL` |
| `target_ref` | `text` |
| `otp_hash` | `text NOT NULL` |
| `attempts` | `smallint DEFAULT 0 NOT NULL` |
| `max_attempts` | `smallint DEFAULT 5 NOT NULL` |
| `password_verified` | `boolean DEFAULT false NOT NULL` |
| `otp_verified` | `boolean DEFAULT false NOT NULL` |
| `consumed` | `boolean DEFAULT false NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `expires_at` | `timestamp with time zone DEFAULT (now() + '00:05:00'::interval) NOT NULL` |
| `ip_address` | `inet` |
| `user_agent` | `text` |

**RLS:** 1 policy(ies).

### step_up_tokens

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `action` | `public.step_up_action NOT NULL` |
| `target_ref` | `text` |
| `token_hash` | `text NOT NULL` |
| `challenge_id` | `uuid NOT NULL` |
| `consumed` | `boolean DEFAULT false NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `expires_at` | `timestamp with time zone DEFAULT (now() + '00:05:00'::interval) NOT NULL` |
| `consumed_at` | `timestamp with time zone` |

**RLS:** 1 policy(ies).

### system_settings

| Coluna | Tipo |
|--------|------|
| `key` | `text NOT NULL` |
| `value` | `jsonb NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_by` | `uuid` |
| `id` | `uuid DEFAULT gen_random_uuid()` |
| `description` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now()` |

**RLS:** 5 policy(ies).

### telemetry_events

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `event_type` | `text NOT NULL` |
| `severity` | `text DEFAULT 'info'::text NOT NULL` |
| `metadata` | `jsonb DEFAULT '{}'::jsonb` |
| `user_id` | `uuid` |
| `session_id` | `text` |
| `url` | `text` |
| `user_agent` | `text` |
| `created_at` | `timestamp with time zone DEFAULT now()` |

**RLS:** 2 policy(ies).

### telemetry_logs

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `event_name` | `text NOT NULL` |
| `user_id` | `uuid` |
| `page_path` | `text` |
| `metadata` | `jsonb DEFAULT '{}'::jsonb` |
| `client_info` | `jsonb DEFAULT '{}'::jsonb` |
| `created_at` | `timestamp with time zone DEFAULT now()` |

**RLS:** 2 policy(ies).

### test_suites_runs

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `test_type` | `text NOT NULL` |
| `results` | `jsonb NOT NULL` |
| `metadata` | `jsonb` |
| `executed_at` | `timestamp with time zone DEFAULT now()` |

**RLS:** 1 policy(ies).

### user_comparisons

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `client_id` | `text` |
| `client_name` | `text` |
| `name` | `text` |
| `items` | `jsonb DEFAULT '[]'::jsonb NOT NULL` |
| `share_token` | `text` |
| `is_public` | `boolean DEFAULT false NOT NULL` |
| `share_expires_at` | `timestamp with time zone` |
| `view_count` | `integer DEFAULT 0 NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### user_known_devices

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `device_fingerprint` | `text NOT NULL` |
| `ip_address` | `text NOT NULL` |
| `user_agent` | `text` |
| `browser_name` | `text` |
| `os_name` | `text` |
| `device_type` | `text` |
| `location` | `text` |
| `first_seen_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `last_seen_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `is_trusted` | `boolean DEFAULT false` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### user_onboarding

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `has_completed_tour` | `boolean DEFAULT false NOT NULL` |
| `current_step` | `integer DEFAULT 0 NOT NULL` |
| `completed_steps` | `jsonb DEFAULT '[]'::jsonb` |
| `started_at` | `timestamp with time zone` |
| `completed_at` | `timestamp with time zone` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### user_passkeys

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `credential_id` | `text NOT NULL` |
| `public_key` | `text NOT NULL` |
| `counter` | `bigint DEFAULT 0 NOT NULL` |
| `device_name` | `text` |
| `transports` | `text[]` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `last_used_at` | `timestamp with time zone` |

**RLS:** 2 policy(ies).

### user_preferences

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `comparison_weights` | `jsonb DEFAULT '{"price": 35, "stock": 20, "colors": 10, "minQty": 15, "leadTime": 10, "verified": 10}'::jsonb NOT NULL` |
| `comparison_column_order` | `jsonb DEFAULT '[]'::jsonb NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `filter_states` | `jsonb DEFAULT '{}'::jsonb NOT NULL` |

**RLS:** 3 policy(ies).

### user_roles

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `role` | `public.app_role DEFAULT 'vendedor'::public.app_role NOT NULL` |

**RLS:** 4 policy(ies).

### video_variant_links

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `video_id` | `text NOT NULL` |
| `variant_id` | `text NOT NULL` |
| `variant_name` | `text` |
| `variant_color_hex` | `text` |
| `supplier_code` | `text` |
| `product_id` | `text NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### voice_command_logs

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `transcript` | `text NOT NULL` |
| `action` | `text NOT NULL` |
| `response` | `text` |
| `data` | `jsonb DEFAULT '{}'::jsonb` |
| `duration_ms` | `integer` |
| `success` | `boolean DEFAULT true` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 2 policy(ies).

### webauthn_challenges

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `challenge` | `text NOT NULL` |
| `kind` | `text NOT NULL` |
| `expires_at` | `timestamp with time zone DEFAULT (now() + '00:05:00'::interval) NOT NULL` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### webhook_configs

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid` |
| `system` | `text NOT NULL` |
| `name` | `text NOT NULL` |
| `url` | `text NOT NULL` |
| `secret` | `text` |
| `events` | `text[] NOT NULL` |
| `is_active` | `boolean DEFAULT true` |
| `max_retries` | `integer DEFAULT 3` |
| `retry_delay_seconds` | `integer DEFAULT 60` |
| `last_triggered_at` | `timestamp with time zone` |
| `total_calls` | `integer DEFAULT 0` |
| `failed_calls` | `integer DEFAULT 0` |
| `created_at` | `timestamp with time zone DEFAULT now()` |
| `secret_ref` | `text` |
| `consecutive_failures` | `integer DEFAULT 0 NOT NULL` |
| `auto_disabled_at` | `timestamp with time zone` |
| `auto_disabled_reason` | `text` |
| `updated_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).

### webhook_deliveries

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `webhook_id` | `uuid NOT NULL` |
| `event` | `text NOT NULL` |
| `payload` | `jsonb` |
| `payload_hash` | `text` |
| `status_code` | `integer` |
| `response_body_truncated` | `text` |
| `attempt` | `integer DEFAULT 1 NOT NULL` |
| `success` | `boolean DEFAULT false NOT NULL` |
| `error_message` | `text` |
| `delivered_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 2 policy(ies).

### webhook_delivery_metrics

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `occurred_at` | `timestamp with time zone DEFAULT now() NOT NULL` |
| `request_id` | `text NOT NULL` |
| `direction` | `text NOT NULL` |
| `source` | `text NOT NULL` |
| `event_type` | `text` |
| `endpoint` | `text` |
| `http_status` | `integer` |
| `duration_ms` | `integer` |
| `attempt` | `integer DEFAULT 1 NOT NULL` |
| `success` | `boolean NOT NULL` |
| `error_class` | `text` |
| `error_message` | `text` |
| `payload_bytes` | `integer` |
| `metadata` | `jsonb DEFAULT '{}'::jsonb NOT NULL` |

**RLS:** 8 policy(ies).

### webhook_logs

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `webhook_id` | `uuid` |
| `event_type` | `text NOT NULL` |
| `payload` | `jsonb NOT NULL` |
| `status_code` | `integer` |
| `response_body` | `text` |
| `success` | `boolean` |
| `attempt_number` | `integer DEFAULT 1` |
| `created_at` | `timestamp with time zone DEFAULT now()` |
| `duration_ms` | `integer` |

**RLS:** 1 policy(ies).

### webhook_retry_claims

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `webhook_id` | `uuid NOT NULL` |
| `event` | `text NOT NULL` |
| `payload` | `jsonb` |
| `payload_hash` | `text` |
| `attempt` | `integer NOT NULL` |
| `claimed_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 1 policy(ies).

### workspace_notifications

| Coluna | Tipo |
|--------|------|
| `id` | `uuid DEFAULT gen_random_uuid() NOT NULL` |
| `user_id` | `uuid NOT NULL` |
| `title` | `text NOT NULL` |
| `message` | `text NOT NULL` |
| `type` | `text DEFAULT 'info'::text NOT NULL` |
| `category` | `text DEFAULT 'system'::text NOT NULL` |
| `is_read` | `boolean DEFAULT false NOT NULL` |
| `action_url` | `text` |
| `metadata` | `jsonb DEFAULT '{}'::jsonb` |
| `created_at` | `timestamp with time zone DEFAULT now() NOT NULL` |

**RLS:** 4 policy(ies).
