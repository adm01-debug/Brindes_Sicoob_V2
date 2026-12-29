# Objetos que faltam no banco — cruzamento com o código da main

Leitura **somente leitura** pela API de gestão. Nada aplicado, nada gravado no registro.

## Contagem corrigida das 451

A versão anterior contava 285 em JÁ EXISTE. Uma delas estava em JÁ EXISTE com **zero objetos comparados**,
ou seja, nada foi de fato verificado nela. Passou para SEM OBJETO e a contagem foi refeita:

| Grupo | Versões |
|---|---|
| JÁ EXISTE | 284 |
| PARCIAL | 51 |
| NÃO EXISTE | 74 |
| SEM OBJETO | 42 |
| **Total** | **451** |

## Objetos que faltam

**292 objetos** ausentes do banco, somando as 74 NÃO EXISTE e as 51 PARCIAL:

| Tipo | Quantos |
|---|---|
| idxs | 150 |
| trigs | 50 |
| tables | 49 |
| funcs | 40 |
| views | 2 |
| types | 1 |

## Cruzamento com o código — o resultado importante

Os objetos de tabela, função e visão (91 dos 292 — gatilho e índice não são chamados pelo código)
foram procurados no código da main: `src/` e `supabase/functions/`, 2.460 arquivos.

**USADO HOJE e ausente: 4 objetos.** E nenhum deles é deste banco:

| Objeto | Onde é usado | Dono |
|---|---|---|
| `companies` | `supabase/functions/expert-chat/index.ts` | banco **externo** do CRM |
| `company_addresses` | `supabase/functions/crm-db-bridge/index.ts` | banco **externo** do CRM |
| `contact_emails` | `supabase/functions/crm-db-bridge/index.ts` | banco **externo** do CRM |
| `contact_phones` | `supabase/functions/crm-db-bridge/index.ts` | banco **externo** do CRM |

As quatro vivem no CRM da Promo, não neste projeto. O código aponta para elas com
`EXTERNAL_CRM_URL` e `EXTERNAL_CRM_SERVICE_ROLE_KEY`, não com o cliente deste banco.
Portanto **não faltam aqui** e não geram migration.

### Os outros 87

Nenhum é consultado ou chamado pelo código. São **SEM USO**: tabela, função e visão que
nenhuma tela, serviço ou edge function toca. Aplicá-los não conserta nada e só aumenta o banco.

### Conferência que evitou um falso alarme

Quatro funções apareceram como ausentes na primeira passada e o código as chama:
`approve_sicoob_order`, `reject_sicoob_order`, `search_products_semantic` e
`ensure_default_favorite_list`. Todas **existem no banco** — o extrator de nomes das migrations
falhou nelas. Só por isso não virou um pedido de migration desnecessário.

## Conclusão

**Não há tela quebrada por migration ausente.** A lista dos USADOS é, na prática, vazia para
este banco. O que as 74 NÃO EXISTE e as 51 PARCIAL guardam é histórico — tabela e função que
foram desenhadas e abandonadas, não buraco em produção.

Recomendação: **não criar migration nova agora.** O ganho seria zero de funcionalidade e
o custo seria 292 objetos a mais para manter. O registro pode ser alinhado mais tarde
(só os 284 JÁ EXISTE), mas isso também não muda comportamento — é organização.

## Anexo — os 292 objetos ausentes

| Tipo | Objeto | Migration de origem |
|---|---|---|
| funcs | `_rls_test_as` | `20260426130639_eb1f50ad-de51-4942-95a7-e7f8b03f59d8` |
| funcs | `add_product_novelty` | `20260109154430_b2728cb8-f45f-418c-932f-56d27e5e3a44` |
| funcs | `add_product_novelty` | `20260109154850_3e05ac1c-3b6e-49dc-9498-0db657489478` |
| funcs | `archive_old_admin_audit_logs` | `20260504221011_e1ce4e59-35af-4b99-8f3d-83b2f344e307` |
| funcs | `audit_mcp_key_insert` | `20260425203612_2b1ed5ce-0518-4d5e-9041-3511b5c8ba13` |
| funcs | `audit_mcp_key_revoke` | `20260425203612_2b1ed5ce-0518-4d5e-9041-3511b5c8ba13` |
| funcs | `auto_create_commission_entry` | `20260416154332_bbeb74b9-5778-41cd-a12c-6fe3f15ef1d6` |
| funcs | `central_visao_consolidada` | `20261222210000_sic002_papel_central` |
| funcs | `check_seller_cart_limit` | `20260214152115_900b7a1c-3aa4-48e7-afc1-5e44ea411a12` |
| funcs | `cleanup_expired_novelties` | `20260109154430_b2728cb8-f45f-418c-932f-56d27e5e3a44` |
| funcs | `consolidate_pa_orders` | `20260503000002_sicoob_consolidation_logic` |
| funcs | `create_quote_version` | `20251228100001_quote_versioning` |
| funcs | `dispatch_internal_edge` | `20261218240000_var102_crons_watchers_e_filas` |
| funcs | `expirar_orcamentos_vencidos` | `20261222203000_sic056_expiracao_automatica_orcamento` |
| funcs | `get_active_novelties` | `20260109154430_b2728cb8-f45f-418c-932f-56d27e5e3a44` |
| funcs | `get_active_novelties` | `20260109154850_3e05ac1c-3b6e-49dc-9498-0db657489478` |
| funcs | `get_color_filters` | `20260109125132_c8eb2ca4-378d-455c-b380-0f1b3b55efd6` |
| funcs | `get_novelties_stats` | `20260109154430_b2728cb8-f45f-418c-932f-56d27e5e3a44` |
| funcs | `get_novelties_stats` | `20260109154850_3e05ac1c-3b6e-49dc-9498-0db657489478` |
| funcs | `get_user_central_id` | `20261222210000_sic002_papel_central` |
| funcs | `get_web_vitals_regression` | `20260417115234_fc88065c-9498-42e5-8acd-a10b991168fa` |
| funcs | `get_web_vitals_summary` | `20260417115234_fc88065c-9498-42e5-8acd-a10b991168fa` |
| funcs | `get_web_vitals_summary` | `20260417170750_40444ea3-f73b-48ab-b056-23f1624bef26` |
| funcs | `log_mcp_key_changes` | `20260425194941_dd1323f8-735b-41ee-9307-fe7f413b7b2f` |
| funcs | `log_price_change` | `20251227100008_product_price_history` |
| funcs | `notify_approval_request` | `20260504214118_b9c97a48-0aee-42ec-a55b-2f21e517aa48` |
| funcs | `pa_belongs_to_user_singular` | `20260503000001_sicoob_profile_hierarchy` |
| funcs | `permanent_delete_record` | `20260102_20260102205635_add_soft_delete_support` |
| funcs | `products_generate_search_vector` | `20251215002803_1c29a752-89f0-406e-ba83-9332854de192` |
| funcs | `restore_record` | `20260102_20260102205635_add_soft_delete_support` |
| funcs | `run_cleanup_notifications` | `20261218240000_var102_crons_watchers_e_filas` |
| funcs | `run_collections_watcher` | `20261218240000_var102_crons_watchers_e_filas` |
| funcs | `run_comparison_price_watcher` | `20261218240000_var102_crons_watchers_e_filas` |
| funcs | `run_favorites_watcher` | `20261218240000_var102_crons_watchers_e_filas` |
| funcs | `run_process_queue` | `20261218240000_var102_crons_watchers_e_filas` |
| funcs | `run_process_scheduled_reports` | `20261218240000_var102_crons_watchers_e_filas` |
| funcs | `set_seller_id_default` | `20260426125603_b96b3daf-08f4-4edd-bf2f-835a6c673dbf` |
| funcs | `soft_delete_record` | `20260102_20260102205635_add_soft_delete_support` |
| funcs | `validate_commission_status` | `20260416153503_5163f0f9-e6f0-4664-9f53-8cdb24d9150e` |
| funcs | `vincular_usuario_central` | `20261222210000_sic002_papel_central` |
| idxs | `idx_addresses_company` | `20260108014732_22444765-aa2c-47b2-afb4-f942541d622d` |
| idxs | `idx_admin_audit_log_role_actions` | `20260426101707_47c20611-2342-44a9-8ad3-981586b226dd` |
| idxs | `idx_admin_audit_log_y2026_m05_created_at` | `20260515134521_5a4fd25a-60b0-4c47-904c-31a77b01357d` |
| idxs | `idx_admin_audit_log_y2026_m06_created_at` | `20260515134521_5a4fd25a-60b0-4c47-904c-31a77b01357d` |
| idxs | `idx_ai_usage_user_created` | `20260412232015_a2d0b391-3c88-4cb8-8c47-0f49cb59524f` |
| idxs | `idx_analytics_events_created` | `20251228100003_analytics_events` |
| idxs | `idx_approval_tokens_token` | `20260317214344_7220ff37-54d9-40bb-84f7-024f87321175` |
| idxs | `idx_audit_trail_created` | `20251228100004_audit_trail` |
| idxs | `idx_bitrix_clients_bitrix_id` | `20251214185703_ccfe43ae-d38d-40bd-a327-56e2c378b26e` |
| idxs | `idx_bitrix_deals_client_id` | `20251214185703_ccfe43ae-d38d-40bd-a327-56e2c378b26e` |
| idxs | `idx_bitrix_sync_logs_synced_by` | `20251214185703_ccfe43ae-d38d-40bd-a327-56e2c378b26e` |
| idxs | `idx_cache_entries_created` | `20251228100005_cache_entries` |
| idxs | `idx_categories_deleted_at` | `20260102_20260102205635_add_soft_delete_support` |
| idxs | `idx_clients_deleted_at` | `20260102_20260102205635_add_soft_delete_support` |
| idxs | `idx_clients_email` | `20251227100009_sql_optimizations` |
| idxs | `idx_clients_name_search` | `20251227100009_sql_optimizations` |
| idxs | `idx_clients_segment` | `20251227100009_sql_optimizations` |
| idxs | `idx_collection_items_product` | `20251227100009_sql_optimizations` |
| idxs | `idx_collections_deleted_at` | `20260102_20260102205635_add_soft_delete_support` |
| idxs | `idx_collections_user` | `20251227100009_sql_optimizations` |
| idxs | `idx_color_groups_active` | `20260109125132_c8eb2ca4-378d-455c-b380-0f1b3b55efd6` |
| idxs | `idx_color_nuances_active` | `20260109125132_c8eb2ca4-378d-455c-b380-0f1b3b55efd6` |
| idxs | `idx_color_variations_active` | `20260109125132_c8eb2ca4-378d-455c-b380-0f1b3b55efd6` |
| idxs | `idx_color_variations_group` | `20260109125132_c8eb2ca4-378d-455c-b380-0f1b3b55efd6` |
| idxs | `idx_commission_entries_order_id` | `20260416182133_c21e8da8-e57f-4a37-90e1-764aa94489c9` |
| idxs | `idx_commission_rules_seller_id` | `20260416182133_c21e8da8-e57f-4a37-90e1-764aa94489c9` |
| idxs | `idx_companies_bitrix` | `20260108014732_22444765-aa2c-47b2-afb4-f942541d622d` |
| idxs | `idx_companies_cnpj` | `20260108014732_22444765-aa2c-47b2-afb4-f942541d622d` |
| idxs | `idx_companies_nome_fantasia` | `20260108014732_22444765-aa2c-47b2-afb4-f942541d622d` |
| idxs | `idx_companies_ramo` | `20260108014732_22444765-aa2c-47b2-afb4-f942541d622d` |
| idxs | `idx_companies_razao_social` | `20260108014732_22444765-aa2c-47b2-afb4-f942541d622d` |
| idxs | `idx_companies_responsavel` | `20260108014732_22444765-aa2c-47b2-afb4-f942541d622d` |
| idxs | `idx_companies_status` | `20260108014732_22444765-aa2c-47b2-afb4-f942541d622d` |
| idxs | `idx_contacts_company` | `20260108014732_22444765-aa2c-47b2-afb4-f942541d622d` |
| idxs | `idx_contacts_nome` | `20260108014732_22444765-aa2c-47b2-afb4-f942541d622d` |
| idxs | `idx_contacts_principal` | `20260108014732_22444765-aa2c-47b2-afb4-f942541d622d` |
| idxs | `idx_emails_contact` | `20260108014732_22444765-aa2c-47b2-afb4-f942541d622d` |
| idxs | `idx_expert_conversations_seller` | `20251215002227_ba71d2dc-e527-4f63-8c01-ca9b43f83daf` |
| idxs | `idx_expert_messages_conversation` | `20251215002227_ba71d2dc-e527-4f63-8c01-ca9b43f83daf` |
| idxs | `idx_favorite_items_unique` | `20260420123931_cfdf94d4-a89e-4f3a-bd30-2a7f43cc62df` |
| idxs | `idx_feature_flags_created` | `20251228100006_feature_flags` |
| idxs | `idx_future_stock_color` | `20260201155941_b988554d-1888-42e4-badc-ae2300cabd1c` |
| idxs | `idx_future_stock_expected_date` | `20260201155941_b988554d-1888-42e4-badc-ae2300cabd1c` |
| idxs | `idx_future_stock_product_id` | `20260201155941_b988554d-1888-42e4-badc-ae2300cabd1c` |
| idxs | `idx_future_stock_status` | `20260201155941_b988554d-1888-42e4-badc-ae2300cabd1c` |
| idxs | `idx_invoices_order` | `20260502174252_a88e3c13-46b8-4ce4-b1b8-c8500d390f3d` |
| idxs | `idx_magic_up_generations_favorite` | `20260216110718_f0a3e9e7-0ae7-4a15-9fea-5e5f50d0940d` |
| idxs | `idx_magic_up_generations_user` | `20260216110718_f0a3e9e7-0ae7-4a15-9fea-5e5f50d0940d` |
| idxs | `idx_notifications_created_at` | `20251220140213_3ea8f71f-d506-46a7-8f3b-ef6b5607a592` |
| idxs | `idx_notifications_is_read` | `20251220140213_3ea8f71f-d506-46a7-8f3b-ef6b5607a592` |
| idxs | `idx_notifications_read` | `20251227100009_sql_optimizations` |
| idxs | `idx_notifications_user_id` | `20251220140213_3ea8f71f-d506-46a7-8f3b-ef6b5607a592` |
| idxs | `idx_notifications_user_read` | `20260412232015_a2d0b391-3c88-4cb8-8c47-0f49cb59524f` |
| idxs | `idx_notifications_user_unread` | `20251227100009_sql_optimizations` |
| idxs | `idx_novelties_expires` | `20260109154430_b2728cb8-f45f-418c-932f-56d27e5e3a44` |
| idxs | `idx_novelties_highlighted` | `20260109154430_b2728cb8-f45f-418c-932f-56d27e5e3a44` |
| idxs | `idx_novelties_product` | `20260109154430_b2728cb8-f45f-418c-932f-56d27e5e3a44` |
| idxs | `idx_novelties_supplier` | `20260109154430_b2728cb8-f45f-418c-932f-56d27e5e3a44` |
| idxs | `idx_optimization_logs_created` | `20251228100007_optimization_logs` |
| idxs | `idx_order_history_order` | `20251227100009_sql_optimizations` |
| idxs | `idx_orders_client` | `20251227100009_sql_optimizations` |
| idxs | `idx_orders_created` | `20251227100009_sql_optimizations` |
| idxs | `idx_orders_deleted_at` | `20260102_20260102205635_add_soft_delete_support` |
| idxs | `idx_orders_delivery` | `20251227100009_sql_optimizations` |
| idxs | `idx_orders_number` | `20251227100009_sql_optimizations` |
| idxs | `idx_orders_org_id` | `20260412232015_a2d0b391-3c88-4cb8-8c47-0f49cb59524f` |
| idxs | `idx_orders_status` | `20251227100009_sql_optimizations` |
| idxs | `idx_organizations_slug` | `20260317194959_773dfabc-50d4-4d78-b9aa-14841212b934` |
| idxs | `idx_password_reset_requests_email` | `20251231024259_526ec13a-dacb-4a65-a724-61688978e5fb` |
| idxs | `idx_password_reset_requests_status` | `20251231024259_526ec13a-dacb-4a65-a724-61688978e5fb` |
| idxs | `idx_personalization_areas_product` | `20260324201423_2dcd7bae-b019-488e-82e9-909882093806` |
| idxs | `idx_personalization_locations_product_type` | `20251214201605_1110a792-a1c9-43b9-9832-4cd68610e0ab` |
| idxs | `idx_personalization_sizes_technique_code` | `20251214201605_1110a792-a1c9-43b9-9832-4cd68610e0ab` |
| idxs | `idx_personalization_sizes_technique_id` | `20251214201605_1110a792-a1c9-43b9-9832-4cd68610e0ab` |
| idxs | `idx_personalizations_item` | `20260412232015_a2d0b391-3c88-4cb8-8c47-0f49cb59524f` |
| idxs | `idx_phones_contact` | `20260108014732_22444765-aa2c-47b2-afb4-f942541d622d` |
| idxs | `idx_price_history_created` | `20260317205124_5fdf0e1d-c8cb-49bd-8324-d63f86795020` |
| idxs | `idx_price_history_date` | `20251227100008_product_price_history` |
| idxs | `idx_price_history_product` | `20251227100008_product_price_history` |
| idxs | `idx_price_history_product` | `20260317205124_5fdf0e1d-c8cb-49bd-8324-d63f86795020` |
| idxs | `idx_product_component_location_techniques_location_id` | `20251214202150_2537b013-3d76-49df-b2a9-1b345cc14878` |
| idxs | `idx_product_component_location_techniques_technique_id` | `20251214202150_2537b013-3d76-49df-b2a9-1b345cc14878` |
| idxs | `idx_product_component_locations_component_id` | `20251214202150_2537b013-3d76-49df-b2a9-1b345cc14878` |
| idxs | `idx_product_components_product_id` | `20251214202150_2537b013-3d76-49df-b2a9-1b345cc14878` |
| idxs | `idx_product_supplier_sources_product_id` | `20260325124134_358bb2ce-0972-48ac-95a5-54b456907dd5` |
| idxs | `idx_products_category` | `20251227100009_sql_optimizations` |
| idxs | `idx_products_category_price` | `20251227100009_sql_optimizations` |
| idxs | `idx_products_deleted_at` | `20260102_20260102205635_add_soft_delete_support` |
| idxs | `idx_products_description_trgm` | `20251215002803_1c29a752-89f0-406e-ba83-9332854de192` |
| idxs | `idx_products_name_search` | `20251227100009_sql_optimizations` |
| idxs | `idx_products_name_trgm` | `20251215002803_1c29a752-89f0-406e-ba83-9332854de192` |
| idxs | `idx_products_price` | `20251227100009_sql_optimizations` |
| idxs | `idx_products_search_vector` | `20251215002803_1c29a752-89f0-406e-ba83-9332854de192` |
| idxs | `idx_products_sku` | `20251227100009_sql_optimizations` |
| idxs | `idx_products_stock` | `20251227100009_sql_optimizations` |
| idxs | `idx_profiles_central_id` | `20261222210000_sic002_papel_central` |
| idxs | `idx_profiles_cooperativa` | `20260502143127_cebe731a-273c-4205-8836-c8819504e437` |
| idxs | `idx_profiles_pa` | `20260502143127_cebe731a-273c-4205-8836-c8819504e437` |
| idxs | `idx_quote_approval_tokens_quote_id` | `20251220131603_2a51652f-dd05-4607-9579-062611aa46e7` |
| idxs | `idx_quote_approval_tokens_token` | `20251220131603_2a51652f-dd05-4607-9579-062611aa46e7` |
| idxs | `idx_quote_comments_created` | `20251227100006_quote_comments` |
| idxs | `idx_quote_comments_created` | `20251227100009_sql_optimizations` |
| idxs | `idx_quote_comments_quote` | `20251227100006_quote_comments` |
| idxs | `idx_quote_comments_quote` | `20251227100009_sql_optimizations` |
| idxs | `idx_quote_history_created` | `20251227100009_sql_optimizations` |
| idxs | `idx_quote_history_created_at` | `20251220131225_6ad66331-ea04-4f49-89fe-80b0531fef66` |
| idxs | `idx_quote_history_quote` | `20251227100009_sql_optimizations` |
| idxs | `idx_quote_history_quote_id` | `20251220131225_6ad66331-ea04-4f49-89fe-80b0531fef66` |
| idxs | `idx_quote_item_personalizations_item_id` | `20251214194907_a5a0f44d-0504-411d-842a-cb07597b6ed5` |
| idxs | `idx_quote_item_personalizations_technique_id` | `20251214194907_a5a0f44d-0504-411d-842a-cb07597b6ed5` |
| idxs | `idx_quote_items_product` | `20251227100009_sql_optimizations` |
| idxs | `idx_quote_items_quote` | `20251227100009_sql_optimizations` |
| idxs | `idx_quotes_bitrix_deal_id` | `20251214194907_a5a0f44d-0504-411d-842a-cb07597b6ed5` |
| idxs | `idx_quotes_bitrix_quote_id` | `20260219121904_7de3c366-2024-4691-b6dd-2cb0c438fa18` |
| idxs | `idx_quotes_client` | `20251227100009_sql_optimizations` |
| idxs | `idx_quotes_client_id` | `20251214194907_a5a0f44d-0504-411d-842a-cb07597b6ed5` |
| idxs | `idx_quotes_created` | `20251227100009_sql_optimizations` |
| idxs | `idx_quotes_deleted_at` | `20260102_20260102205635_add_soft_delete_support` |
| idxs | `idx_quotes_number` | `20251227100009_sql_optimizations` |
| idxs | `idx_quotes_org_id` | `20260412232015_a2d0b391-3c88-4cb8-8c47-0f49cb59524f` |
| idxs | `idx_quotes_parent` | `20251228100001_quote_versioning` |
| idxs | `idx_quotes_sales_rep` | `20251227100009_sql_optimizations` |
| idxs | `idx_quotes_seller_id` | `20251214194907_a5a0f44d-0504-411d-842a-cb07597b6ed5` |
| idxs | `idx_quotes_status` | `20251214194907_a5a0f44d-0504-411d-842a-cb07597b6ed5` |
| idxs | `idx_quotes_status` | `20251227100009_sql_optimizations` |
| idxs | `idx_quotes_status_created` | `20251227100009_sql_optimizations` |
| idxs | `idx_quotes_valid_until` | `20251227100009_sql_optimizations` |
| idxs | `idx_rate_limits_created` | `20251228100008_rate_limits` |
| idxs | `idx_redis_config_created` | `20251228100009_redis_config` |
| idxs | `idx_sales_goals_deadline` | `20251227100009_sql_optimizations` |
| idxs | `idx_sales_goals_user` | `20251227100009_sql_optimizations` |
| idxs | `idx_seller_cart_items_cart` | `20260214152115_900b7a1c-3aa4-48e7-afc1-5e44ea411a12` |
| idxs | `idx_seller_carts_seller` | `20260214152115_900b7a1c-3aa4-48e7-afc1-5e44ea411a12` |
| idxs | `idx_suppliers_deleted_at` | `20260102_20260102205635_add_soft_delete_support` |
| idxs | `idx_sync_jobs_created` | `20251227100005_sync_jobs` |
| idxs | `idx_sync_jobs_status` | `20251227100005_sync_jobs` |
| idxs | `idx_template_versions_created` | `20251228100010_template_versions` |
| idxs | `idx_two_factor_secrets_created` | `20251228100011_two_factor_secrets` |
| idxs | `idx_user_achievements_user` | `20251227100009_sql_optimizations` |
| idxs | `idx_user_filters_context` | `20251227100007_user_filter_presets` |
| idxs | `idx_user_filters_user` | `20251227100007_user_filter_presets` |
| idxs | `idx_user_known_devices_user_fingerprint` | `20251231121324_9bfed8fc-56ff-45e4-8175-e1bd0bb0f72f` |
| idxs | `idx_user_known_devices_user_ip` | `20251231121324_9bfed8fc-56ff-45e4-8175-e1bd0bb0f72f` |
| idxs | `idx_user_passkeys_credential_id` | `20251231124614_527fd53c-cfd4-4106-b454-fdc2ed3a708e` |
| idxs | `idx_web_vitals_created_at` | `20260323225021_544d47f7-3124-4c33-9ea0-cc6cd8ab9652` |
| idxs | `idx_web_vitals_metric_created` | `20260417115234_fc88065c-9498-42e5-8acd-a10b991168fa` |
| idxs | `idx_web_vitals_metric_name` | `20260323225021_544d47f7-3124-4c33-9ea0-cc6cd8ab9652` |
| idxs | `idx_web_vitals_page_metric` | `20260417115234_fc88065c-9498-42e5-8acd-a10b991168fa` |
| idxs | `idx_web_vitals_user_id` | `20260416182133_c21e8da8-e57f-4a37-90e1-764aa94489c9` |
| idxs | `idx_websocket_sessions_created` | `20251228100012_websocket_sessions` |
| tables | `achievements` | `20251215113936_0e13449e-e4f8-4811-8902-d69704923f5c` |
| tables | `admin_audit_log_archive` | `20260504221011_e1ce4e59-35af-4b99-8f3d-83b2f344e307` |
| tables | `analytics_events` | `20251228100003_analytics_events` |
| tables | `audit_trail` | `20251228100004_audit_trail` |
| tables | `bitrix_clients` | `20251214185703_ccfe43ae-d38d-40bd-a327-56e2c378b26e` |
| tables | `bitrix_deals` | `20251214185703_ccfe43ae-d38d-40bd-a327-56e2c378b26e` |
| tables | `bitrix_sync_logs` | `20251214185703_ccfe43ae-d38d-40bd-a327-56e2c378b26e` |
| tables | `cache_entries` | `20251228100005_cache_entries` |
| tables | `color_groups` | `20260109125132_c8eb2ca4-378d-455c-b380-0f1b3b55efd6` |
| tables | `color_nuances` | `20260109125132_c8eb2ca4-378d-455c-b380-0f1b3b55efd6` |
| tables | `color_variations` | `20260109125132_c8eb2ca4-378d-455c-b380-0f1b3b55efd6` |
| tables | `commission_entries` | `20260416153503_5163f0f9-e6f0-4664-9f53-8cdb24d9150e` |
| tables | `commission_rules` | `20260416153503_5163f0f9-e6f0-4664-9f53-8cdb24d9150e` |
| tables | `companies` | `20260108014732_22444765-aa2c-47b2-afb4-f942541d622d` |
| tables | `company_addresses` | `20260108014732_22444765-aa2c-47b2-afb4-f942541d622d` |
| tables | `company_contacts` | `20260108014732_22444765-aa2c-47b2-afb4-f942541d622d` |
| tables | `contact_emails` | `20260108014732_22444765-aa2c-47b2-afb4-f942541d622d` |
| tables | `contact_phones` | `20260108014732_22444765-aa2c-47b2-afb4-f942541d622d` |
| tables | `feature_flags` | `20251228100006_feature_flags` |
| tables | `future_stock_entries` | `20260201155941_b988554d-1888-42e4-badc-ae2300cabd1c` |
| tables | `geo_allowed_countries` | `20251231130817_8aeff4f3-66df-41e0-a380-c7ffe3c03f96` |
| tables | `logistics_tracking` | `20260503000000_sicoob_rbac_infrastructure` |
| tables | `optimization_logs` | `20251228100007_optimization_logs` |
| tables | `order_history` | `20251220141234_12ce9efd-dc19-41da-81d7-e7cd50562473` |
| tables | `personalization_locations` | `20251214201605_1110a792-a1c9-43b9-9832-4cd68610e0ab` |
| tables | `personalization_sizes` | `20251214201605_1110a792-a1c9-43b9-9832-4cd68610e0ab` |
| tables | `personalization_techniques` | `20251214194907_a5a0f44d-0504-411d-842a-cb07597b6ed5` |
| tables | `product_novelties` | `20260109154430_b2728cb8-f45f-418c-932f-56d27e5e3a44` |
| tables | `product_personalization_areas` | `20260324201423_2dcd7bae-b019-488e-82e9-909882093806` |
| tables | `product_price_history` | `20251227100008_product_price_history` |
| tables | `product_price_history` | `20260317205124_5fdf0e1d-c8cb-49bd-8324-d63f86795020` |
| tables | `product_supplier_sources` | `20260325124134_358bb2ce-0972-48ac-95a5-54b456907dd5` |
| tables | `quote_number_counters` | `20260219133353_4495e564-cec8-44b1-a590-1fb18ca8c91d` |
| tables | `rate_limits` | `20251228100008_rate_limits` |
| tables | `redis_config` | `20251228100009_redis_config` |
| tables | `roles` | `20251231023800_2b909a8a-cd0f-484e-8abf-bc0656fe3b54` |
| tables | `security_settings` | `20251231130817_8aeff4f3-66df-41e0-a380-c7ffe3c03f96` |
| tables | `seller_achievements` | `20251215113936_0e13449e-e4f8-4811-8902-d69704923f5c` |
| tables | `seller_gamification` | `20251215113936_0e13449e-e4f8-4811-8902-d69704923f5c` |
| tables | `store_rewards` | `20251227170236_52049167-ddfd-492a-847c-55c74c36321a` |
| tables | `sync_jobs` | `20251227100005_sync_jobs` |
| tables | `template_versions` | `20251228100010_template_versions` |
| tables | `two_factor_secrets` | `20251228100011_two_factor_secrets` |
| tables | `user_2fa_settings` | `20251231024837_c924e1c3-b77f-4076-9cdc-195effdf6ea2` |
| tables | `user_allowed_ips` | `20251231024837_c924e1c3-b77f-4076-9cdc-195effdf6ea2` |
| tables | `user_filter_presets` | `20251227100007_user_filter_presets` |
| tables | `user_rewards` | `20251227170236_52049167-ddfd-492a-847c-55c74c36321a` |
| tables | `web_vitals` | `20260323225021_544d47f7-3124-4c33-9ea0-cc6cd8ab9652` |
| tables | `websocket_sessions` | `20251228100012_websocket_sessions` |
| trigs | `enforce_seller_cart_limit` | `20260214152115_900b7a1c-3aa4-48e7-afc1-5e44ea411a12` |
| trigs | `on_approval_request_created` | `20260504214118_b9c97a48-0aee-42ec-a55b-2f21e517aa48` |
| trigs | `on_approval_status_change` | `20260503220418_7d0d76d8-3b54-4554-aaea-6750ed654c77` |
| trigs | `on_order_status_change` | `20260504161835_585add0d-394c-4f4d-b587-589750c70f37` |
| trigs | `prevent_profile_role_change` | `20260317222414_40f1b3e0-564b-40b4-84ec-819a732de4aa` |
| trigs | `products_search_vector_trigger` | `20251215002803_1c29a752-89f0-406e-ba83-9332854de192` |
| trigs | `set_quote_number` | `20251214194907_a5a0f44d-0504-411d-842a-cb07597b6ed5` |
| trigs | `set_quote_number` | `20260219133353_4495e564-cec8-44b1-a590-1fb18ca8c91d` |
| trigs | `tr_audit_order_status` | `20260502175334_93cdfc03-97b2-4de9-9e60-5152452316b5` |
| trigs | `tr_audit_order_status_change` | `20260502174647_e6dbb1b4-e317-48af-83c3-5cef1aef6728` |
| trigs | `tr_audit_sicoob_order_status` | `20260503195511_9bfebfbb-30c5-44b0-b1b4-7fa3a00d6bdb` |
| trigs | `tr_check_fulfillment_transition` | `20260502181222_36afa705-d6ba-4204-9dbe-d83ae8f87598` |
| trigs | `tr_log_quote_status_change` | `20260503152237_8abc882e-7fc0-4b9a-b3b0-bf7fc0f9c6ea` |
| trigs | `trg_` | `20260502174252_a88e3c13-46b8-4ce4-b1b8-c8500d390f3d` |
| trigs | `trg_audit_mcp_key_insert` | `20260425203612_2b1ed5ce-0518-4d5e-9041-3511b5c8ba13` |
| trigs | `trg_audit_mcp_key_revoke` | `20260425203612_2b1ed5ce-0518-4d5e-9041-3511b5c8ba13` |
| trigs | `trg_auto_commission_on_order` | `20260416154332_bbeb74b9-5778-41cd-a12c-6fe3f15ef1d6` |
| trigs | `trg_log_mcp_key_changes` | `20260425194941_dd1323f8-735b-41ee-9307-fe7f413b7b2f` |
| trigs | `trg_log_mcp_key_revocation` | `20260425194004_db7a2794-4593-4af0-8bdf-8e347d139100` |
| trigs | `trg_notify_discount_approval` | `20260414232135_91832f4f-3bda-41e0-8707-cac75a069d44` |
| trigs | `trg_quotes_increment_version` | `20260417112433_c918513d-709c-44cc-87e6-5752a1818c3b` |
| trigs | `trg_set_seller_id_default_dar` | `20260426125603_b96b3daf-08f4-4edd-bf2f-835a6c673dbf` |
| trigs | `trg_set_seller_id_default_orders` | `20260426125603_b96b3daf-08f4-4edd-bf2f-835a6c673dbf` |
| trigs | `trg_set_seller_id_default_qatokens` | `20260426125603_b96b3daf-08f4-4edd-bf2f-835a6c673dbf` |
| trigs | `trg_set_seller_id_default_qtemplates` | `20260426125603_b96b3daf-08f4-4edd-bf2f-835a6c673dbf` |
| trigs | `trg_set_seller_id_default_quotes` | `20260426125603_b96b3daf-08f4-4edd-bf2f-835a6c673dbf` |
| trigs | `trg_validate_commission_status` | `20260416153503_5163f0f9-e6f0-4664-9f53-8cdb24d9150e` |
| trigs | `trg_validate_discount_status` | `20260414232135_91832f4f-3bda-41e0-8707-cac75a069d44` |
| trigs | `trg_validate_sicoob_order` | `20260502152357_35e058ba-a7e7-43e4-80a4-a67de8324edf` |
| trigs | `trigger_log_price` | `20251227100008_product_price_history` |
| trigs | `trigger_sicoob_order_flow_intelligence` | `20260504153856_e43d2900-2f34-4243-ad29-ccdd26393a8a` |
| trigs | `update_access_security_settings_updated_at` | `20260220001443_54c4d527-34ff-47cb-b192-8821dee4b9ae` |
| trigs | `update_bitrix_clients_updated_at` | `20251214185703_ccfe43ae-d38d-40bd-a327-56e2c378b26e` |
| trigs | `update_city_whitelist_updated_at` | `20260220001443_54c4d527-34ff-47cb-b192-8821dee4b9ae` |
| trigs | `update_commission_entries_updated_at` | `20260416153503_5163f0f9-e6f0-4664-9f53-8cdb24d9150e` |
| trigs | `update_commission_rules_updated_at` | `20260416153503_5163f0f9-e6f0-4664-9f53-8cdb24d9150e` |
| trigs | `update_companies_updated_at` | `20260108014732_22444765-aa2c-47b2-afb4-f942541d622d` |
| trigs | `update_company_addresses_updated_at` | `20260108014732_22444765-aa2c-47b2-afb4-f942541d622d` |
| trigs | `update_company_contacts_updated_at` | `20260108014732_22444765-aa2c-47b2-afb4-f942541d622d` |
| trigs | `update_expert_conversations_updated_at` | `20251215002227_ba71d2dc-e527-4f63-8c01-ca9b43f83daf` |
| trigs | `update_future_stock_entries_updated_at` | `20260201155941_b988554d-1888-42e4-badc-ae2300cabd1c` |
| trigs | `update_ip_whitelist_updated_at` | `20260220001443_54c4d527-34ff-47cb-b192-8821dee4b9ae` |
| trigs | `update_personalization_techniques_updated_at` | `20251214194907_a5a0f44d-0504-411d-842a-cb07597b6ed5` |
| trigs | `update_product_components_updated_at` | `20251214202150_2537b013-3d76-49df-b2a9-1b345cc14878` |
| trigs | `update_product_novelties_updated_at` | `20260109154430_b2728cb8-f45f-418c-932f-56d27e5e3a44` |
| trigs | `update_seller_cart_items_updated_at` | `20260214152115_900b7a1c-3aa4-48e7-afc1-5e44ea411a12` |
| trigs | `update_seller_gamification_updated_at` | `20251215113936_0e13449e-e4f8-4811-8902-d69704923f5c` |
| trigs | `update_simulator_wizard_drafts_updated_at` | `20260214005421_b5727086-f390-4df4-99c3-77343477b962` |
| trigs | `update_user_2fa_settings_updated_at` | `20251231024837_c924e1c3-b77f-4076-9cdc-195effdf6ea2` |
| trigs | `update_user_onboarding_updated_at` | `20251227175512_1e710604-28f2-4cc0-8b47-3c59cda3580e` |
| types | `fulfillment_status` | `20251220141234_12ce9efd-dc19-41da-81d7-e7cd50562473` |
| views | `v_color_hierarchy` | `20260109125132_c8eb2ca4-378d-455c-b380-0f1b3b55efd6` |
| views | `v_product_novelties` | `20260109154430_b2728cb8-f45f-418c-932f-56d27e5e3a44` |
