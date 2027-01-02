# Tabelas

Um arquivo por tabela em `tables/<schema>/<tabela>.md` (colunas, constraints, índices, RLS/policies, triggers, grants). Métricas de volume em `stats.md`.

| tabela | tipo | RLS | policies | colunas | realtime | comentário |
|---|---|---|---|---|---|---|
| [private._backup_workspace_notifications_20261202](tables/private/backup_workspace_notifications_20261202.md) | table | sim | 0 | 11 | não |  |
| [private.quote_price_attestations](tables/private/quote_price_attestations.md) | table | sim | 0 | 14 | não | Atestados transitórios e privados de preços validados pela Edge contra o catálogo autoritativo. |
| [public._backup_bitrix_clients_20261221](tables/public/backup_bitrix_clients_20261221.md) | table | sim | 1 | 16 | não |  |
| [public._backup_bitrix_deals_20261221](tables/public/backup_bitrix_deals_20261221.md) | table | sim | 1 | 11 | não |  |
| [public._backup_bitrix_sync_logs_20261221](tables/public/backup_bitrix_sync_logs_20261221.md) | table | sim | 1 | 8 | não |  |
| [public._backup_custom_kits_pinned_20261118](tables/public/backup_custom_kits_pinned_20261118.md) | table | sim | 1 | 6 | não | Estado de is_pinned/last_used_at/updated_at dos kits fixados imediatamente antes de 20261118130400_pin_custom_kit_atomically. RLS habilitada sem policy: somente superusuario e o owner da tabela leem. |
| [public._backup_quotes_bitrix_legado_20261221](tables/public/backup_quotes_bitrix_legado_20261221.md) | table | sim | 1 | 10 | não |  |
| [public.access_blocked_log](tables/public/access_blocked_log.md) | table | sim | 2 | 10 | não |  |
| [public.access_security_settings](tables/public/access_security_settings.md) | table | sim | 1 | 8 | não |  |
| [public.admin_audit_log](tables/public/admin_audit_log.md) | partitioned | sim | 2 | 18 | não |  |
| [public.admin_audit_log_default](tables/public/admin_audit_log_default.md) | table (partição) | sim | 2 | 18 | não |  |
| [public.admin_audit_log_y2024](tables/public/admin_audit_log_y2024.md) | table (partição) | sim | 2 | 18 | não |  |
| [public.admin_audit_log_y2025](tables/public/admin_audit_log_y2025.md) | table (partição) | sim | 2 | 18 | não |  |
| [public.admin_audit_log_y2026_m01](tables/public/admin_audit_log_y2026_m01.md) | table (partição) | sim | 2 | 18 | não |  |
| [public.admin_audit_log_y2026_m02](tables/public/admin_audit_log_y2026_m02.md) | table (partição) | sim | 2 | 18 | não |  |
| [public.admin_audit_log_y2026_m03](tables/public/admin_audit_log_y2026_m03.md) | table (partição) | sim | 2 | 18 | não |  |
| [public.admin_audit_log_y2026_m04](tables/public/admin_audit_log_y2026_m04.md) | table (partição) | sim | 2 | 18 | não |  |
| [public.admin_audit_log_y2026_m05](tables/public/admin_audit_log_y2026_m05.md) | table (partição) | sim | 2 | 18 | não |  |
| [public.admin_audit_log_y2026_m06](tables/public/admin_audit_log_y2026_m06.md) | table (partição) | sim | 2 | 18 | não |  |
| [public.admin_audit_log_y2026_m07](tables/public/admin_audit_log_y2026_m07.md) | table (partição) | sim | 2 | 18 | não |  |
| [public.admin_audit_log_y2026_m08](tables/public/admin_audit_log_y2026_m08.md) | table (partição) | sim | 2 | 18 | não |  |
| [public.admin_audit_log_y2026_m09](tables/public/admin_audit_log_y2026_m09.md) | table (partição) | sim | 2 | 18 | não |  |
| [public.admin_audit_log_y2026_m10](tables/public/admin_audit_log_y2026_m10.md) | table (partição) | sim | 2 | 18 | não |  |
| [public.admin_audit_log_y2026_m11](tables/public/admin_audit_log_y2026_m11.md) | table (partição) | sim | 2 | 18 | não |  |
| [public.admin_audit_log_y2026_m12](tables/public/admin_audit_log_y2026_m12.md) | table (partição) | sim | 2 | 18 | não |  |
| [public.admin_audit_log_y2027_m01](tables/public/admin_audit_log_y2027_m01.md) | table (partição) | sim | 2 | 18 | não |  |
| [public.admin_audit_log_y2027_m02](tables/public/admin_audit_log_y2027_m02.md) | table (partição) | sim | 2 | 18 | não |  |
| [public.admin_audit_log_y2027_m03](tables/public/admin_audit_log_y2027_m03.md) | table (partição) | sim | 2 | 18 | não |  |
| [public.admin_audit_log_y2027_m04](tables/public/admin_audit_log_y2027_m04.md) | table (partição) | sim | 2 | 18 | não |  |
| [public.admin_config_audit](tables/public/admin_config_audit.md) | table | sim | 1 | 7 | não |  |
| [public.admin_settings](tables/public/admin_settings.md) | table | sim | 3 | 6 | não |  |
| [public.ai_insights_cache](tables/public/ai_insights_cache.md) | table | sim | 4 | 11 | não |  |
| [public.ai_usage_events](tables/public/ai_usage_events.md) | table | sim | 2 | 6 | não |  |
| [public.ai_usage_logs](tables/public/ai_usage_logs.md) | table | sim | 3 | 13 | não |  |
| [public.ai_usage_quotas](tables/public/ai_usage_quotas.md) | table | sim | 4 | 6 | não |  |
| [public.ai_workflows](tables/public/ai_workflows.md) | table | sim | 4 | 11 | não | ADM-31: definicao persistida dos fluxos do canvas "Workflows IA". A execucao e feita por execute_ai_workflow(). |
| [public.art_file_attachments](tables/public/art_file_attachments.md) | table | sim | 4 | 20 | não |  |
| [public.audit_evidence](tables/public/audit_evidence.md) | table | sim | 2 | 13 | não | PLA-X02: matriz de evidencias tecnicas exibida em /admin/auditoria/evidencias. Cada linha aponta arquivo real do repo e criterio de aceite verificavel. |
| [public.audit_log](tables/public/audit_log.md) | table | sim | 2 | 10 | não |  |
| [public.blog_posts](tables/public/blog_posts.md) | table | sim | 4 | 12 | não |  |
| [public.bot_detection_log](tables/public/bot_detection_log.md) | table | sim | 2 | 9 | não |  |
| [public.campaigns](tables/public/campaigns.md) | table | sim | 1 | 9 | não |  |
| [public.cart_items](tables/public/cart_items.md) | table | sim | 1 | 12 | não |  |
| [public.cart_templates](tables/public/cart_templates.md) | table | sim | 1 | 7 | não |  |
| [public.catalog_marketing_terms](tables/public/catalog_marketing_terms.md) | table | sim | 4 | 11 | não | Vocabulário editorial do portal para classificar produtos externos sem alterar o cadastro mestre. |
| [public.catalog_product_marketing](tables/public/catalog_product_marketing.md) | table | sim | 3 | 4 | não | Associa produtos do catálogo externo a termos editoriais do portal Sicoob. |
| [public.category_icons](tables/public/category_icons.md) | table | sim | 4 | 7 | não |  |
| [public.city_whitelist](tables/public/city_whitelist.md) | table | sim | 1 | 8 | não |  |
| [public.cms_banners](tables/public/cms_banners.md) | table | sim | 5 | 11 | não |  |
| [public.cms_config](tables/public/cms_config.md) | table | sim | 4 | 4 | não |  |
| [public.cms_sections](tables/public/cms_sections.md) | table | sim | 5 | 8 | não |  |
| [public.collection_item_reactions](tables/public/collection_item_reactions.md) | table | sim | 2 | 8 | não |  |
| [public.collection_items](tables/public/collection_items.md) | table | sim | 4 | 10 | não |  |
| [public.collection_items_trash](tables/public/collection_items_trash.md) | table | sim | 3 | 13 | não |  |
| [public.collections](tables/public/collections.md) | table | sim | 4 | 14 | não |  |
| [public.comparison_reactions](tables/public/comparison_reactions.md) | table | sim | 2 | 8 | não |  |
| [public.component_media](tables/public/component_media.md) | table | sim | 4 | 10 | não |  |
| [public.connection_test_history](tables/public/connection_test_history.md) | table | sim | 3 | 21 | não |  |
| [public.cooperativa_budgets](tables/public/cooperativa_budgets.md) | table | sim | 9 | 9 | não |  |
| [public.cooperativas](tables/public/cooperativas.md) | table | sim | 4 | 15 | não |  |
| [public.cooperativas_parceiras](tables/public/cooperativas_parceiras.md) | table | sim | 1 | 9 | não |  |
| [public.cost_centers](tables/public/cost_centers.md) | table | sim | 2 | 8 | não |  |
| [public.coupon_redemptions](tables/public/coupon_redemptions.md) | table | sim | 2 | 10 | não |  |
| [public.coupons](tables/public/coupons.md) | table | sim | 1 | 13 | não |  |
| [public.crm_deals](tables/public/crm_deals.md) | table | sim | 4 | 19 | não | CRM nativo (substitui os negocios do Bitrix24): um negocio por orcamento (quote_id unico), criado/atualizado por sync_quote_to_crm ou pelo painel /admin/conexoes (aba CRM). |
| [public.cron_dispatch_runs](tables/public/cron_dispatch_runs.md) | table | sim | 1 | 9 | não | Uma linha por disparo HTTP assincrono feito por cron via pg_net. O resultado e materializado por collect_cron_dispatch_results(), porque net.http_post devolve request_id e nao status HTTP. |
| [public.custom_kits](tables/public/custom_kits.md) | table | sim | 4 | 23 | sim |  |
| [public.device_login_notifications](tables/public/device_login_notifications.md) | table | sim | 1 | 9 | sim |  |
| [public.discount_approval_requests](tables/public/discount_approval_requests.md) | table | sim | 1 | 15 | sim |  |
| [public.e2e_cleanup_audit](tables/public/e2e_cleanup_audit.md) | table | sim | 1 | 16 | não |  |
| [public.e2e_cleanup_rate_limit](tables/public/e2e_cleanup_rate_limit.md) | table | sim | 8 | 4 | não |  |
| [public.entity_versions](tables/public/entity_versions.md) | table | sim | 2 | 8 | não |  |
| [public.espelho_colaboradores](tables/public/espelho_colaboradores.md) | table | sim | 1 | 13 | não | DAT-02: copia somente leitura de Dep. Pessoal V3 colaboradores + cargos + departamentos. Sem dado sensivel (LGPD). |
| [public.espelho_fornecedores](tables/public/espelho_fornecedores.md) | table | sim | 1 | 28 | não | DAT-01: copia somente leitura de Singu V2 companies(is_supplier) + suppliers. Dono continua sendo o Singu. |
| [public.espelho_transportadoras](tables/public/espelho_transportadoras.md) | table | sim | 1 | 24 | não | DAT-01: copia somente leitura de Singu V2 companies(is_carrier) + carriers. Alimenta a estimativa de frete. |
| [public.expert_conversations](tables/public/expert_conversations.md) | table | sim | 1 | 6 | não |  |
| [public.expert_messages](tables/public/expert_messages.md) | table | sim | 1 | 5 | não |  |
| [public.export_audit_log](tables/public/export_audit_log.md) | table | sim | 1 | 9 | não |  |
| [public.export_jobs](tables/public/export_jobs.md) | table | sim | 2 | 14 | não |  |
| [public.external_connections](tables/public/external_connections.md) | table | sim | 1 | 15 | não |  |
| [public.external_connections_sync_log](tables/public/external_connections_sync_log.md) | table | sim | 1 | 13 | não |  |
| [public.favorite_item_reactions](tables/public/favorite_item_reactions.md) | table | sim | 2 | 8 | não |  |
| [public.favorite_items](tables/public/favorite_items.md) | table | sim | 4 | 11 | não |  |
| [public.favorite_items_trash](tables/public/favorite_items_trash.md) | table | sim | 1 | 11 | não |  |
| [public.favorite_lists](tables/public/favorite_lists.md) | table | sim | 4 | 15 | não |  |
| [public.file_scan_logs](tables/public/file_scan_logs.md) | table | sim | 1 | 8 | não |  |
| [public.follow_up_reminders](tables/public/follow_up_reminders.md) | table | sim | 1 | 12 | não |  |
| [public.generated_mockups](tables/public/generated_mockups.md) | table | sim | 1 | 20 | não |  |
| [public.hardening_health_snapshots](tables/public/hardening_health_snapshots.md) | table | sim | 1 | 7 | não |  |
| [public.health_probe_runs](tables/public/health_probe_runs.md) | table | sim | 1 | 7 | não | EDG-45: uma linha por verificacao de disponibilidade do portal. Alimentada por probe_sicoob_portal_health() a cada 5 minutos. |
| [public.inbound_webhook_endpoints](tables/public/inbound_webhook_endpoints.md) | table | sim | 1 | 14 | não |  |
| [public.inbound_webhook_events](tables/public/inbound_webhook_events.md) | table | sim | 2 | 16 | não |  |
| [public.industry_recommendation_products](tables/public/industry_recommendation_products.md) | table | sim | 2 | 9 | não |  |
| [public.industry_recommendations](tables/public/industry_recommendations.md) | table | sim | 2 | 10 | não |  |
| [public.integration_credentials](tables/public/integration_credentials.md) | table | sim | 4 | 9 | não |  |
| [public.ip_access_control](tables/public/ip_access_control.md) | table | sim | 2 | 8 | não |  |
| [public.ip_whitelist](tables/public/ip_whitelist.md) | table | sim | 1 | 7 | não |  |
| [public.kit_collaborators](tables/public/kit_collaborators.md) | table | sim | 4 | 8 | não |  |
| [public.kit_comments](tables/public/kit_comments.md) | table | sim | 4 | 9 | sim |  |
| [public.kit_share_tokens](tables/public/kit_share_tokens.md) | table | sim | 1 | 13 | não |  |
| [public.kit_templates](tables/public/kit_templates.md) | table | sim | 4 | 18 | não |  |
| [public.kit_variants](tables/public/kit_variants.md) | table | sim | 4 | 11 | não |  |
| [public.limit_increase_requests](tables/public/limit_increase_requests.md) | table | sim | 4 | 11 | não |  |
| [public.local_products](tables/public/local_products.md) | table | sim | 4 | 24 | não | Base local de produtos importados por planilha em /admin/cadastros (decisao do dono, 24/12/2026). Nao substitui o catalogo mestre externo, que segue somente leitura. |
| [public.login_attempts](tables/public/login_attempts.md) | table | sim | 3 | 8 | sim |  |
| [public.magic_up_brand_kits](tables/public/magic_up_brand_kits.md) | table | sim | 4 | 15 | não |  |
| [public.magic_up_campaigns](tables/public/magic_up_campaigns.md) | table | sim | 4 | 15 | não |  |
| [public.magic_up_comments](tables/public/magic_up_comments.md) | table | sim | 4 | 7 | não |  |
| [public.magic_up_generations](tables/public/magic_up_generations.md) | table | sim | 1 | 22 | não |  |
| [public.magic_up_public_shares](tables/public/magic_up_public_shares.md) | table | sim | 4 | 12 | não |  |
| [public.magic_up_reactions](tables/public/magic_up_reactions.md) | table | sim | 4 | 7 | não |  |
| [public.manager_notification_config](tables/public/manager_notification_config.md) | table | sim | 1 | 6 | não |  |
| [public.mcp_access_violations](tables/public/mcp_access_violations.md) | table | sim | 1 | 11 | não |  |
| [public.mcp_api_keys](tables/public/mcp_api_keys.md) | table | sim | 4 | 13 | sim |  |
| [public.mcp_full_grantors](tables/public/mcp_full_grantors.md) | table | sim | 4 | 4 | não |  |
| [public.mcp_key_auto_revocations](tables/public/mcp_key_auto_revocations.md) | table | sim | 1 | 7 | não |  |
| [public.mockup_drafts](tables/public/mockup_drafts.md) | table | sim | 1 | 13 | não |  |
| [public.mockup_prompt_configs](tables/public/mockup_prompt_configs.md) | table | sim | 1 | 10 | não |  |
| [public.mockup_prompt_history](tables/public/mockup_prompt_history.md) | table | sim | 2 | 10 | não |  |
| [public.mockup_templates](tables/public/mockup_templates.md) | table | sim | 4 | 14 | não |  |
| [public.monthly_health_reports](tables/public/monthly_health_reports.md) | table | sim | 1 | 9 | não | DOC-34: um ciclo por mes do relatorio de saude enviado a gestao. `period` unico garante um e-mail por mes; `sent_at` nulo = gravado e nao entregue. |
| [public.newsletter_subscribers](tables/public/newsletter_subscribers.md) | table | sim | 5 | 7 | não |  |
| [public.notification_channels](tables/public/notification_channels.md) | table | sim | 4 | 6 | não | Catálogo de canais de entrega (kill switch global). Linha ausente = canal ativo. Leitura/escrita só is_admin(); config sem segredo (CHECK). |
| [public.notification_digests](tables/public/notification_digests.md) | table | sim | 1 | 9 | não |  |
| [public.notification_logs](tables/public/notification_logs.md) | table | sim | 1 | 8 | não |  |
| [public.notification_preferences](tables/public/notification_preferences.md) | table | sim | 1 | 11 | não | Preferências privadas de entrega e agrupamento de notificações de cada usuário. |
| [public.notification_templates](tables/public/notification_templates.md) | table | sim | 4 | 11 | não | Textos de notificação editáveis por sistema/evento/canal. Linha ausente ou inválida = texto padrão do código (fallback obrigatório). Escrita só is_admin(). |
| [public.notifications](tables/public/notifications.md) | table | sim | 4 | 25 | sim |  |
| [public.optimization_queue](tables/public/optimization_queue.md) | table | sim | 1 | 14 | não |  |
| [public.optimization_queue_runs](tables/public/optimization_queue_runs.md) | table | sim | 1 | 8 | não |  |
| [public.order_approval_history](tables/public/order_approval_history.md) | table | sim | 2 | 8 | não |  |
| [public.order_audit_events](tables/public/order_audit_events.md) | table | sim | 5 | 13 | não |  |
| [public.order_comments](tables/public/order_comments.md) | table | sim | 5 | 12 | não |  |
| [public.order_consolidation_orders](tables/public/order_consolidation_orders.md) | table | sim | 1 | 4 | não |  |
| [public.order_consolidations](tables/public/order_consolidations.md) | table | sim | 1 | 11 | não |  |
| [public.order_duplicate_requests](tables/public/order_duplicate_requests.md) | table | sim | 1 | 6 | não |  |
| [public.order_invoices](tables/public/order_invoices.md) | table | sim | 4 | 15 | não |  |
| [public.order_items](tables/public/order_items.md) | table | sim | 4 | 10 | não |  |
| [public.order_logistics](tables/public/order_logistics.md) | table | sim | 4 | 11 | não |  |
| [public.order_logistics_tracking](tables/public/order_logistics_tracking.md) | table | sim | 5 | 15 | não |  |
| [public.order_payments](tables/public/order_payments.md) | table | sim | 4 | 12 | não |  |
| [public.order_pilot_approvals](tables/public/order_pilot_approvals.md) | table | sim | 5 | 14 | não |  |
| [public.order_template_items](tables/public/order_template_items.md) | table | sim | 5 | 10 | não |  |
| [public.order_templates](tables/public/order_templates.md) | table | sim | 5 | 11 | não |  |
| [public.orders](tables/public/orders.md) | table | sim | 4 | 28 | sim |  |
| [public.organization_members](tables/public/organization_members.md) | table | sim | 4 | 8 | não |  |
| [public.organizations](tables/public/organizations.md) | table | sim | 3 | 9 | não |  |
| [public.outbound_webhooks](tables/public/outbound_webhooks.md) | table | sim | 1 | 17 | não |  |
| [public.ownership_audit_reports](tables/public/ownership_audit_reports.md) | table | sim | 3 | 11 | não |  |
| [public.ownership_repair_logs](tables/public/ownership_repair_logs.md) | table | sim | 1 | 13 | não |  |
| [public.pa_budget_adjustments](tables/public/pa_budget_adjustments.md) | table | sim | 2 | 11 | não |  |
| [public.pa_budget_allocations](tables/public/pa_budget_allocations.md) | table | sim | 4 | 6 | não |  |
| [public.pa_budget_entries](tables/public/pa_budget_entries.md) | table | sim | 2 | 13 | não |  |
| [public.pa_budgets](tables/public/pa_budgets.md) | table | sim | 9 | 16 | não |  |
| [public.pa_category_thresholds](tables/public/pa_category_thresholds.md) | table | sim | 4 | 5 | não |  |
| [public.pa_notification_settings](tables/public/pa_notification_settings.md) | table | sim | 6 | 7 | não |  |
| [public.pa_singularidades](tables/public/pa_singularidades.md) | table | sim | 4 | 7 | não | LEGADO (vazia em 09/12/2026): a singular viva é public.cooperativas. Não gravar aqui; use /admin/estrutura-legada para reconciliar. |
| [public.password_reset_requests](tables/public/password_reset_requests.md) | table | sim | 5 | 8 | não |  |
| [public.permissions](tables/public/permissions.md) | table | sim | 4 | 7 | não |  |
| [public.personalization_simulations](tables/public/personalization_simulations.md) | table | sim | 4 | 12 | não |  |
| [public.pontos_atendimento](tables/public/pontos_atendimento.md) | table | sim | 4 | 10 | não | LEGADO (vazia em 09/12/2026): o PA vivo é public.postos_atendimento. Não gravar aqui; use /admin/estrutura-legada para reconciliar. |
| [public.portfolio_items](tables/public/portfolio_items.md) | table | sim | 4 | 11 | não |  |
| [public.postos_atendimento](tables/public/postos_atendimento.md) | table | sim | 4 | 11 | não |  |
| [public.pre_login_ip_checks](tables/public/pre_login_ip_checks.md) | table | sim | 1 | 6 | não | DOC-05: veredito do IP coletado pela edge pre-login-ip-check antes do signInWithPassword, consumido por password_verification_hook para rejeitar a emissao do token. Janela curta (ver password_verification_hook); limpeza por pg_cron abaixo. |
| [public.price_history](tables/public/price_history.md) | table | sim | 1 | 5 | não |  |
| [public.product_categories](tables/public/product_categories.md) | table | sim | 5 | 11 | não |  |
| [public.product_component_location_techniques](tables/public/product_component_location_techniques.md) | table | sim | 4 | 8 | não |  |
| [public.product_component_locations](tables/public/product_component_locations.md) | table | sim | 4 | 14 | não |  |
| [public.product_components](tables/public/product_components.md) | table | sim | 4 | 10 | não |  |
| [public.product_group_components](tables/public/product_group_components.md) | table | sim | 4 | 8 | não |  |
| [public.product_group_location_techniques](tables/public/product_group_location_techniques.md) | table | sim | 4 | 8 | não |  |
| [public.product_group_locations](tables/public/product_group_locations.md) | table | sim | 4 | 10 | não |  |
| [public.product_group_members](tables/public/product_group_members.md) | table | sim | 4 | 6 | não |  |
| [public.product_groups](tables/public/product_groups.md) | table | sim | 4 | 8 | não |  |
| [public.product_price_freshness_overrides](tables/public/product_price_freshness_overrides.md) | table | sim | 4 | 6 | não |  |
| [public.product_sync_logs](tables/public/product_sync_logs.md) | table | sim | 2 | 12 | não |  |
| [public.product_views](tables/public/product_views.md) | table | sim | 2 | 7 | sim |  |
| [public.profiles](tables/public/profiles.md) | table | sim | 3 | 21 | não |  |
| [public.public_token_failures](tables/public/public_token_failures.md) | table | sim | 2 | 8 | não |  |
| [public.push_subscriptions](tables/public/push_subscriptions.md) | table | sim | 1 | 10 | não |  |
| [public.qa_block_monitor_runs](tables/public/qa_block_monitor_runs.md) | table | sim | 1 | 6 | não | QA-62/PLC-35: uma linha por verificacao do qa-block-monitor (cron ou botao Verificar agora). blocks = [{type, count?, message}] com type ERROR_SPIKE, RLS_VIOLATION ou TELEMETRY_OFFLINE. Escrita so por service_role; leitura por can_view_telemetry(). |
| [public.qa_release_evidences](tables/public/qa_release_evidences.md) | table | sim | 4 | 8 | não |  |
| [public.qa_releases](tables/public/qa_releases.md) | table | sim | 4 | 8 | não |  |
| [public.qa_rls_audits](tables/public/qa_rls_audits.md) | table | sim | 1 | 8 | não |  |
| [public.qa_run_steps](tables/public/qa_run_steps.md) | table | sim | 4 | 6 | não |  |
| [public.qa_runs](tables/public/qa_runs.md) | table | sim | 2 | 9 | não |  |
| [public.query_telemetry](tables/public/query_telemetry.md) | table | sim | 2 | 23 | não |  |
| [public.quote_approval_evidence_key_rotations](tables/public/quote_approval_evidence_key_rotations.md) | table | sim | 1 | 6 | não | DB-12: histórico de rotação da chave HMAC que assina a evidência de aceite. A chave ativa é a única com is_active em quote_approval_evidence_keys. |
| [public.quote_approval_evidence_keys](tables/public/quote_approval_evidence_keys.md) | table | sim | 1 | 5 | não |  |
| [public.quote_approval_tokens](tables/public/quote_approval_tokens.md) | table | sim | 4 | 24 | não |  |
| [public.quote_audit_logs](tables/public/quote_audit_logs.md) | table | sim | 1 | 8 | não |  |
| [public.quote_comments](tables/public/quote_comments.md) | table | sim | 4 | 8 | não |  |
| [public.quote_consolidations](tables/public/quote_consolidations.md) | table | sim | 1 | 7 | não |  |
| [public.quote_history](tables/public/quote_history.md) | table | sim | 1 | 10 | não | Trilha de auditoria imutável de orçamentos; usuários autenticados apenas inserem eventos em seu próprio nome. |
| [public.quote_item_personalizations](tables/public/quote_item_personalizations.md) | table | sim | 4 | 17 | não |  |
| [public.quote_items](tables/public/quote_items.md) | table | sim | 4 | 31 | sim | Itens do orçamento. Publicada em supabase_realtime (DB-25) porque GestorOrcamentos assina postgres_changes nesta tabela; RLS quote_items_select_scope limita o que cada sessão recebe. |
| [public.quote_number_counters](tables/public/quote_number_counters.md) | table | sim | 0 | 3 | não | DB-10: contador anual de numero de orcamento. Uma linha por ano; o UPDATE ... RETURNING tranca a linha e serializa os INSERTs concorrentes. |
| [public.quote_save_idempotency](tables/public/quote_save_idempotency.md) | table | sim | 2 | 5 | não |  |
| [public.quote_templates](tables/public/quote_templates.md) | table | sim | 4 | 19 | não |  |
| [public.quotes](tables/public/quotes.md) | table | sim | 4 | 57 | sim |  |
| [public.request_rate_limits](tables/public/request_rate_limits.md) | table | sim | 2 | 8 | não |  |
| [public.rls_denial_log](tables/public/rls_denial_log.md) | table | sim | 4 | 16 | não |  |
| [public.role_migration_batches](tables/public/role_migration_batches.md) | table | sim | 4 | 14 | não |  |
| [public.role_migration_items](tables/public/role_migration_items.md) | table | sim | 4 | 12 | não |  |
| [public.role_permissions](tables/public/role_permissions.md) | table | sim | 4 | 4 | não |  |
| [public.sales_goals](tables/public/sales_goals.md) | table | sim | 4 | 15 | não |  |
| [public.saved_filters](tables/public/saved_filters.md) | table | sim | 4 | 11 | não |  |
| [public.saved_trends_views](tables/public/saved_trends_views.md) | table | sim | 1 | 6 | não |  |
| [public.scheduled_exports](tables/public/scheduled_exports.md) | table | sim | 1 | 11 | não |  |
| [public.scheduled_notifications](tables/public/scheduled_notifications.md) | table | sim | 1 | 16 | não |  |
| [public.scheduled_reports](tables/public/scheduled_reports.md) | table | sim | 4 | 12 | não |  |
| [public.search_analytics](tables/public/search_analytics.md) | table | sim | 2 | 8 | sim | Telemetria imutável de buscas: authenticated possui apenas SELECT/INSERT sujeitos à RLS. |
| [public.secret_rotation_log](tables/public/secret_rotation_log.md) | table | sim | 2 | 8 | não |  |
| [public.seller_cart_items](tables/public/seller_cart_items.md) | table | sim | 1 | 14 | não |  |
| [public.seller_carts](tables/public/seller_carts.md) | table | sim | 1 | 10 | não |  |
| [public.seller_crm_map](tables/public/seller_crm_map.md) | table | sim | 4 | 7 | não | CRM nativo (substitui seller_bitrix_map): vinculo e-mail do vendedor -> cor (hex) e usuario, usado por sync_quote_to_crm. Leitura/escrita por can_manage_connections() em /admin/conexoes. |
| [public.seller_discount_limits](tables/public/seller_discount_limits.md) | table | sim | 4 | 7 | não |  |
| [public.sensitive_access_logs](tables/public/sensitive_access_logs.md) | table | sim | 2 | 10 | não | DB-26: trilha de acesso a dado pessoal (LGPD art. 37). Append-only; escrita só pela RPC consultar_dado_pessoal. |
| [public.sicoob_approval_delegations](tables/public/sicoob_approval_delegations.md) | table | sim | 1 | 13 | não |  |
| [public.sicoob_approval_deliveries](tables/public/sicoob_approval_deliveries.md) | table | sim | 1 | 20 | não |  |
| [public.sicoob_approval_delivery_archive](tables/public/sicoob_approval_delivery_archive.md) | table | sim | 1 | 5 | não |  |
| [public.sicoob_approval_policies](tables/public/sicoob_approval_policies.md) | table | sim | 1 | 10 | não | Políticas versionadas por cooperativa. A ausência de política formal usa somente a base técnica conservadora. |
| [public.sicoob_approval_requests](tables/public/sicoob_approval_requests.md) | table | sim | 3 | 14 | não |  |
| [public.sicoob_approval_worker_dispatches](tables/public/sicoob_approval_worker_dispatches.md) | table | sim | 1 | 7 | não | Despachos do worker de aprovacoes. timed_out de despacho sem entrega pendente e perda de resposta do pg_net, nao falha de entrega. |
| [public.sicoob_brand_competences](tables/public/sicoob_brand_competences.md) | table | sim | 1 | 8 | não | Quem detém a competência de marca (marketing) por cooperativa. NULL em cooperative_id = competência global (ex.: marketing central). Escrita só via RPC grant/revoke_sicoob_brand_competence. |
| [public.sicoob_campaigns](tables/public/sicoob_campaigns.md) | table | sim | 2 | 16 | não |  |
| [public.sicoob_centrais](tables/public/sicoob_centrais.md) | table | sim | 4 | 8 | não |  |
| [public.sicoob_delivery_allocations](tables/public/sicoob_delivery_allocations.md) | table | sim | 1 | 8 | não |  |
| [public.sicoob_delivery_destinations](tables/public/sicoob_delivery_destinations.md) | table | sim | 1 | 6 | não |  |
| [public.sicoob_delivery_receipt_events](tables/public/sicoob_delivery_receipt_events.md) | table | sim | 1 | 9 | não |  |
| [public.sicoob_document_registry](tables/public/sicoob_document_registry.md) | table | sim | 1 | 18 | não | Registro imutável da inspeção por bytes e antimalware antes da promoção ao bucket final privado. |
| [public.sicoob_invitation_events](tables/public/sicoob_invitation_events.md) | table | sim | 1 | 8 | não |  |
| [public.sicoob_invitations](tables/public/sicoob_invitations.md) | table | sim | 1 | 19 | não |  |
| [public.sicoob_kit_quote_requests](tables/public/sicoob_kit_quote_requests.md) | table | sim | 1 | 6 | não |  |
| [public.sicoob_manager_audit](tables/public/sicoob_manager_audit.md) | table | sim | 1 | 7 | não |  |
| [public.sicoob_order_artwork_versions](tables/public/sicoob_order_artwork_versions.md) | table | sim | 1 | 16 | não |  |
| [public.sicoob_order_comments](tables/public/sicoob_order_comments.md) | table | sim | 5 | 12 | não | PLB-40: comentarios do pedido Sicoob. Leitura e escrita herdam o escopo da RLS de sicoob_orders pelo EXISTS; o INSERT tambem exige author_id = auth.uid(). |
| [public.sicoob_order_history](tables/public/sicoob_order_history.md) | table | sim | 2 | 7 | não |  |
| [public.sicoob_order_incident_events](tables/public/sicoob_order_incident_events.md) | table | sim | 1 | 8 | não |  |
| [public.sicoob_order_incidents](tables/public/sicoob_order_incidents.md) | table | sim | 1 | 17 | não | PLB-27: ocorrencia de avaria, falta, troca, atraso ou divergencia em pedido Sicoob, com protocolo e solucao. |
| [public.sicoob_order_invoices](tables/public/sicoob_order_invoices.md) | table | sim | 1 | 11 | não |  |
| [public.sicoob_order_item_destinations](tables/public/sicoob_order_item_destinations.md) | table | sim | 1 | 11 | não |  |
| [public.sicoob_order_item_incident_outcomes](tables/public/sicoob_order_item_incident_outcomes.md) | table | sim | 1 | 11 | não | PLB-27: desfecho da ocorrencia por item do pedido (reposicao, coleta, credito, reembolso ou sem acao). |
| [public.sicoob_order_item_logs](tables/public/sicoob_order_item_logs.md) | table | sim | 1 | 8 | não |  |
| [public.sicoob_order_items](tables/public/sicoob_order_items.md) | table | sim | 1 | 18 | não |  |
| [public.sicoob_order_payments](tables/public/sicoob_order_payments.md) | table | sim | 1 | 17 | não |  |
| [public.sicoob_order_receipt_items](tables/public/sicoob_order_receipt_items.md) | table | sim | 1 | 8 | não | SIC-131: quantidades recebidas, avariadas e faltantes por item, com a ocorrencia aberta para cada divergencia. |
| [public.sicoob_order_receipts](tables/public/sicoob_order_receipts.md) | table | sim | 1 | 8 | não | SIC-131: conferencia de recebimento de pedido avulso, com comprovante inspecionado. |
| [public.sicoob_order_shipments](tables/public/sicoob_order_shipments.md) | table | sim | 1 | 13 | não |  |
| [public.sicoob_orders](tables/public/sicoob_orders.md) | table | sim | 4 | 37 | sim |  |
| [public.sicoob_performance_reports](tables/public/sicoob_performance_reports.md) | table | sim | 1 | 8 | não |  |
| [public.sicoob_quote_reorder_requests](tables/public/sicoob_quote_reorder_requests.md) | table | sim | 1 | 7 | não |  |
| [public.sicoob_reorder_requests](tables/public/sicoob_reorder_requests.md) | table | sim | 1 | 7 | não |  |
| [public.sicoob_rls_audit_logs](tables/public/sicoob_rls_audit_logs.md) | table | sim | 1 | 6 | não |  |
| [public.sicoob_temas](tables/public/sicoob_temas.md) | table | sim | 1 | 5 | não |  |
| [public.simulator_wizard_drafts](tables/public/simulator_wizard_drafts.md) | table | sim | 4 | 9 | não |  |
| [public.sincronizacoes_execucoes](tables/public/sincronizacoes_execucoes.md) | table | sim | 1 | 10 | não | DAT-01/DAT-02: historico de cada rodada de espelhamento. Alvo e o nome da tabela de destino. |
| [public.singulares](tables/public/singulares.md) | table | sim | 3 | 9 | não | LEGADO (vazia em 09/12/2026): a singular viva é public.cooperativas. Não gravar aqui; use /admin/estrutura-legada para reconciliar. |
| [public.step_up_audit_log](tables/public/step_up_audit_log.md) | table | sim | 1 | 11 | não |  |
| [public.step_up_challenges](tables/public/step_up_challenges.md) | table | sim | 1 | 14 | não |  |
| [public.step_up_tokens](tables/public/step_up_tokens.md) | table | sim | 1 | 10 | não |  |
| [public.system_settings](tables/public/system_settings.md) | table | sim | 5 | 7 | não |  |
| [public.telemetry_events](tables/public/telemetry_events.md) | table | sim | 2 | 9 | não |  |
| [public.telemetry_logs](tables/public/telemetry_logs.md) | table | sim | 2 | 7 | não |  |
| [public.test_suites_runs](tables/public/test_suites_runs.md) | table | sim | 1 | 5 | não |  |
| [public.user_comparisons](tables/public/user_comparisons.md) | table | sim | 4 | 12 | não |  |
| [public.user_known_devices](tables/public/user_known_devices.md) | table | sim | 1 | 13 | não |  |
| [public.user_onboarding](tables/public/user_onboarding.md) | table | sim | 4 | 9 | não |  |
| [public.user_passkeys](tables/public/user_passkeys.md) | table | sim | 2 | 9 | não |  |
| [public.user_preferences](tables/public/user_preferences.md) | table | sim | 3 | 7 | não |  |
| [public.user_roles](tables/public/user_roles.md) | table | sim | 4 | 3 | não |  |
| [public.video_variant_links](tables/public/video_variant_links.md) | table | sim | 4 | 8 | não |  |
| [public.voice_command_logs](tables/public/voice_command_logs.md) | table | sim | 2 | 9 | não |  |
| [public.webauthn_challenges](tables/public/webauthn_challenges.md) | table | sim | 1 | 6 | não | Desafios WebAuthn (registration/authentication) por usuario. Acesso exclusivo de service_role; RLS nega anon e authenticated. |
| [public.webhook_configs](tables/public/webhook_configs.md) | table | sim | 4 | 19 | não |  |
| [public.webhook_deliveries](tables/public/webhook_deliveries.md) | table | sim | 2 | 11 | não |  |
| [public.webhook_delivery_metrics](tables/public/webhook_delivery_metrics.md) | table | sim | 8 | 15 | não |  |
| [public.webhook_logs](tables/public/webhook_logs.md) | table | sim | 1 | 10 | não |  |
| [public.webhook_retry_claims](tables/public/webhook_retry_claims.md) | table | sim | 1 | 7 | não | Reserva durável de tentativas antes do enqueue assíncrono; não representa uma entrega nem participa das métricas de sucesso/falha. |
| [public.workspace_notifications](tables/public/workspace_notifications.md) | table | sim | 4 | 10 | não |  |
