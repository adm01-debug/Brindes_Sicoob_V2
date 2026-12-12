# 10 · ACESSO E SEGURANÇA — quem pode o quê

> Gerado automaticamente por AI Context Sync v1.3.2 · commit `c9f0d35119` · branch `main` · 2026-12-12 21:38 UTC
> Não edite à mão — regras humanas vão em `manual/`.

## Perfis / roles identificados

`admin`, `agent`, `agente`, `all`, `assistant`, `completed`, `comprador_pac`, `comprador_singular`, `denied`, `dev`, `dry_run`, `failed`, `gerente_pa`, `gestor_compras`, `gestor_pa`, `granted`, `manager`, `member`, `object`, `owner`, `partial`, `pending`, `perm`, `permission`, `public`, `role`, `running`, `skipped`, `string`, `success`, `supervisor`, `user`, `vendedor`

- Tabelas de perfil/permissão: `user_roles`, `product_group_members`, `roles`, `organization_members`, `permissions`, `role_permissions`, `role_migration_batches`, `role_migration_items`
- Colunas de perfil: `profiles.role` (text DEFAULT 'vendedor'::text), `user_roles.role` (public.app_role DEFAULT 'vendedor'::public.app_role NOT NULL), `expert_messages.role` (text DEFAULT 'user'::text NOT NULL), `organization_members.role` (public.org_role DEFAULT 'member'::public.org_role NOT NULL), `role_permissions.role` (public.app_role NOT NULL), `ai_usage_quotas.role` (public.app_role NOT NULL), `sicoob_invitations.role` (public.app_role NOT NULL)
- Claims do JWT usados em políticas/funções: `role`
- Funções usadas dentro de políticas RLS (a regra real está no corpo delas — veja `06`): `can_approve_discount`, `can_manage`, `can_manage_connections`, `can_manage_quote_scope`, `can_manage_quotes`, `can_view_all_sales`, `can_view_audit_logs`, `can_view_connections`, `can_view_telemetry`, `current_user_cooperativa_id`, `current_user_pa_id`, `get_user_cooperative_id`, `get_user_org_ids`, `get_user_pa_id`, `get_user_singular_id`, `has_org_role`, `has_role`, `is_admin`, `is_admin_strict`, `is_dev`, `is_gerente_pa`, `is_gestor_compras`, `is_kit_collaborator`, `is_kit_owner`, `is_manager_or_admin`, `is_order_owner_or_admin`, `is_supervisor_or_above`, `pa_budget_allocation_write_ok`, `pa_budget_entry_scope_ok`, `sicoob_actor_is_active`, `sicoob_current_actor_can_approve_order`, `sicoob_current_actor_can_issue_invitation`, `sicoob_current_actor_can_manage_consolidation`, `sicoob_current_actor_can_manage_fulfillment`, `sicoob_current_actor_can_read_order`, `sicoob_current_actor_can_receive_consolidation`, `sicoob_current_actor_can_receive_destination`, `sicoob_current_actor_can_view_all_consolidation`, `user_can_access_cooperativa`, `user_can_access_pa`, `user_is_comprador_singular`

## Matriz tabela × operação → quem pode (derivada das políticas RLS)

| Tabela | RLS | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|---|
| `_backup_custom_kits_pinned_20261118` | enabled | public: false | public: false | public: false | public: false |
| `_sicoob_rls_target_tables` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `access_blocked_log` | enabled | public: public.can_manage(auth.uid())<br>authenticated: public.can_manage(( SELECT auth.uid() AS uid)) | service_role: true | — | — |
| `access_security_settings` | enabled | public: public.can_manage(auth.uid())<br>authenticated: (EXISTS ( SELECT 1 FROM public.user_roles ur WHERE ((ur.user_id = ( SELECT auth.uid() AS uid)) AND ((ur.role)::text = ANY (AR | public: public.can_manage(auth.uid())<br>authenticated: (EXISTS ( SELECT 1 FROM public.user_roles ur WHERE ((ur.user_id = ( SELECT auth.uid() AS uid)) AND ((ur.role)::text = ANY (AR | public: public.can_manage(auth.uid())<br>authenticated: (EXISTS ( SELECT 1 FROM public.user_roles ur WHERE ((ur.user_id = ( SELECT auth.uid() AS uid)) AND ((ur.role)::text = ANY (AR | public: public.can_manage(auth.uid())<br>authenticated: (EXISTS ( SELECT 1 FROM public.user_roles ur WHERE ((ur.user_id = ( SELECT auth.uid() AS uid)) AND ((ur.role)::text = ANY (AR |
| `achievements` | enabled | public: is_active = true<br>public: has_role(auth.uid(), 'admin') | public: has_role(auth.uid(), 'admin') | public: has_role(auth.uid(), 'admin') | public: has_role(auth.uid(), 'admin') |
| `admin_audit_log` | enabled | public: is_supervisor_or_above(auth.uid())<br>authenticated: EXISTS ( SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'manager') )<br>authenticated, service_role: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | authenticated, service_role: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | — | — |
| `admin_audit_log_default` | enabled | authenticated, service_role: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | authenticated, service_role: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | — | — |
| `admin_audit_log_y2024` | enabled | authenticated, service_role: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | authenticated, service_role: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | — | — |
| `admin_audit_log_y2025` | enabled | authenticated, service_role: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | authenticated, service_role: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | — | — |
| `admin_audit_log_y2026_m01` | enabled | authenticated, service_role: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | authenticated, service_role: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | — | — |
| `admin_audit_log_y2026_m02` | enabled | authenticated, service_role: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | authenticated, service_role: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | — | — |
| `admin_audit_log_y2026_m03` | enabled | authenticated, service_role: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | authenticated, service_role: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | — | — |
| `admin_audit_log_y2026_m04` | enabled | authenticated, service_role: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | authenticated, service_role: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | — | — |
| `admin_audit_log_y2026_m05` | enabled | authenticated, service_role: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | authenticated, service_role: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | — | — |
| `admin_audit_log_y2026_m06` | enabled | authenticated, service_role: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | authenticated, service_role: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | — | — |
| `admin_audit_log_y2026_m07` | enabled | authenticated, service_role: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | authenticated, service_role: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | — | — |
| `admin_audit_log_y2026_m08` | enabled | authenticated, service_role: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | authenticated, service_role: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | — | — |
| `admin_audit_log_y2026_m09` | enabled | authenticated, service_role: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | authenticated, service_role: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | — | — |
| `admin_audit_log_y2026_m10` | enabled | authenticated, service_role: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | authenticated, service_role: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | — | — |
| `admin_audit_log_y2026_m11` | enabled | public: public.has_role(auth.uid(), 'admin'::public.app_role) | public: public.has_role(auth.uid(), 'admin'::public.app_role) | — | — |
| `admin_audit_log_y2026_m12` | enabled | public: public.has_role(auth.uid(), 'admin'::public.app_role) | public: public.has_role(auth.uid(), 'admin'::public.app_role) | — | — |
| `admin_audit_log_y2027_m01` | enabled | public: public.has_role(auth.uid(), 'admin'::public.app_role) | public: public.has_role(auth.uid(), 'admin'::public.app_role) | — | — |
| `admin_audit_log_y2027_m02` | enabled | public: public.has_role(auth.uid(), 'admin'::public.app_role) | public: public.has_role(auth.uid(), 'admin'::public.app_role) | — | — |
| `admin_audit_log_y2027_m03` | enabled | public: public.has_role(auth.uid(), 'admin'::public.app_role) | public: public.has_role(auth.uid(), 'admin'::public.app_role) | — | — |
| `admin_config_audit` | enabled | authenticated: public.has_role(auth.uid(), 'admin')<br>authenticated: EXISTS ( SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'manager') )<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.has_role(( SELECT auth.uid() AS u | — | — | — |
| `admin_settings` | enabled | authenticated: public.is_admin(( SELECT auth.uid() AS uid)) | authenticated: public.is_admin(( SELECT auth.uid() AS uid)) | authenticated: public.is_admin(( SELECT auth.uid() AS uid)) | — |
| `ai_insights_cache` | enabled | authenticated: ((( SELECT auth.uid() AS uid) = user_id) OR public.is_admin(( SELECT auth.uid() AS uid))) | authenticated: (( SELECT auth.uid() AS uid) = user_id) | authenticated: (( SELECT auth.uid() AS uid) = user_id) | authenticated: ((( SELECT auth.uid() AS uid) = user_id) OR public.is_admin(( SELECT auth.uid() AS uid))) |
| `ai_usage_events` | enabled | authenticated: ((( SELECT auth.uid() AS uid) = user_id) OR public.is_admin(( SELECT auth.uid() AS uid))) | authenticated: (( SELECT auth.uid() AS uid) = user_id) | — | — |
| `ai_usage_logs` | enabled | authenticated: user_id = auth.uid()<br>authenticated: has_role(auth.uid(), 'admin'::app_role)<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS u | service_role: true<br>public: (pg_has_role(CURRENT_USER, 'service_role'::name, 'member'::text) AND true) | service_role: true<br>public: (pg_has_role(CURRENT_USER, 'service_role'::name, 'member'::text) AND true) | — |
| `ai_usage_quotas` | enabled | authenticated: true<br>authenticated: has_role(auth.uid(), 'admin'::app_role)<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS u | authenticated: has_role(auth.uid(), 'admin'::app_role)<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS ui | authenticated: has_role(auth.uid(), 'admin'::app_role)<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS ui | authenticated: has_role(auth.uid(), 'admin'::app_role)<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS ui |
| `ai_workflows` | enabled | authenticated: ((owner_id = ( SELECT auth.uid() AS uid)) OR public.is_supervisor_or_above(( SELECT auth.uid() AS uid))) | authenticated: (owner_id = ( SELECT auth.uid() AS uid)) | authenticated: ((owner_id = ( SELECT auth.uid() AS uid)) OR public.is_supervisor_or_above(( SELECT auth.uid() AS uid))) | authenticated: ((owner_id = ( SELECT auth.uid() AS uid)) OR public.is_supervisor_or_above(( SELECT auth.uid() AS uid))) |
| `analytics_events` | enabled | public: true | — | — | — |
| `art_file_attachments` | enabled | authenticated: ((( SELECT auth.uid() AS uid) = user_id) OR (EXISTS ( SELECT 1 FROM (public.quote_items qi JOIN public.quotes q ON ((q.id = q | public: (( SELECT auth.uid() AS uid) = user_id) | public: (( SELECT auth.uid() AS uid) = user_id) | public: (( SELECT auth.uid() AS uid) = user_id) |
| `audit_evidence` | enabled | authenticated: true<br>authenticated: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | authenticated: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | authenticated: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | authenticated: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) |
| `audit_log` | enabled | authenticated: (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) OR public.has_role(( SELECT auth.uid() AS uid), 'dev' | authenticated: ((user_id = ( SELECT auth.uid() AS uid)) OR (user_id IS NULL)) | — | — |
| `audit_trail` | enabled | public: true | — | — | — |
| `bitrix_clients` | enabled | authenticated: true<br>public: true<br>public: false | public: true<br>public: false | public: true<br>public: false | public: true<br>public: false |
| `bitrix_deals` | enabled | authenticated: true<br>public: true<br>public: false | public: true<br>public: false | public: true<br>public: false | public: true<br>public: false |
| `bitrix_sync_logs` | enabled | authenticated: true<br>public: true<br>public: false | public: true<br>public: false | public: true<br>public: false | public: true<br>public: false |
| `blog_posts` | enabled | public: is_published = true<br>authenticated: EXISTS ( SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('admin', 'superuser') )<br>public: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (EXISTS ( SELECT 1 FROM public.profiles WHERE ((profiles.id = | authenticated: EXISTS ( SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('admin', 'superuser') )<br>public: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (EXISTS ( SELECT 1 FROM public.profiles WHERE ((profiles.id =  | authenticated: EXISTS ( SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('admin', 'superuser') )<br>public: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (EXISTS ( SELECT 1 FROM public.profiles WHERE ((profiles.id =  | authenticated: EXISTS ( SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('admin', 'superuser') )<br>public: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (EXISTS ( SELECT 1 FROM public.profiles WHERE ((profiles.id =  |
| `bot_detection_log` | enabled | authenticated: public.is_dev(( SELECT auth.uid() AS uid)) | service_role: true | — | — |
| `cache_entries` | enabled | public: true | — | — | — |
| `campaigns` | enabled | authenticated: (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) OR public.has_role(( SELECT auth.uid() AS uid), 'dev' | authenticated: (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) OR public.has_role(( SELECT auth.uid() AS uid), 'dev' | authenticated: (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) OR public.has_role(( SELECT auth.uid() AS uid), 'dev' | authenticated: (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) OR public.has_role(( SELECT auth.uid() AS uid), 'dev' |
| `cart_items` | enabled | public: (( SELECT auth.uid() AS uid) = user_id) | public: (( SELECT auth.uid() AS uid) = user_id) | public: (( SELECT auth.uid() AS uid) = user_id) | public: (( SELECT auth.uid() AS uid) = user_id) |
| `cart_templates` | enabled | public: auth.uid() = user_id<br>authenticated: (user_id = ( SELECT auth.uid() AS uid)) | public: auth.uid() = user_id<br>authenticated: (user_id = ( SELECT auth.uid() AS uid)) | public: auth.uid() = user_id<br>authenticated: (user_id = ( SELECT auth.uid() AS uid)) | public: auth.uid() = user_id<br>authenticated: (user_id = ( SELECT auth.uid() AS uid)) |
| `catalog_marketing_term_usage` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `catalog_marketing_terms` | enabled | authenticated: public.sicoob_actor_is_active(( SELECT auth.uid() AS uid)) | authenticated: ((created_by = ( SELECT auth.uid() AS uid)) AND public.sicoob_actor_is_active(( SELECT auth.uid() AS uid)) AND (public.has_ro | authenticated: (public.sicoob_actor_is_active(( SELECT auth.uid() AS uid)) AND (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public | authenticated: (public.sicoob_actor_is_active(( SELECT auth.uid() AS uid)) AND (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public |
| `catalog_product_marketing` | enabled | authenticated: public.sicoob_actor_is_active(( SELECT auth.uid() AS uid)) | authenticated: (public.sicoob_actor_is_active(( SELECT auth.uid() AS uid)) AND (created_by = ( SELECT auth.uid() AS uid)) AND (public.has_ro | — | authenticated: (public.sicoob_actor_is_active(( SELECT auth.uid() AS uid)) AND (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public |
| `categories` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `category_icons` | enabled | public: true | authenticated: public.is_admin(( SELECT auth.uid() AS uid)) | authenticated: public.is_admin(( SELECT auth.uid() AS uid)) | authenticated: public.is_admin(( SELECT auth.uid() AS uid)) |
| `city_whitelist` | enabled | public: public.can_manage(auth.uid())<br>authenticated, service_role: public.can_manage(( SELECT auth.uid() AS uid)) | public: public.can_manage(auth.uid())<br>authenticated, service_role: public.can_manage(( SELECT auth.uid() AS uid)) | public: public.can_manage(auth.uid())<br>authenticated, service_role: public.can_manage(( SELECT auth.uid() AS uid)) | public: public.can_manage(auth.uid())<br>authenticated, service_role: public.can_manage(( SELECT auth.uid() AS uid)) |
| `clients` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `cms_banners` | enabled | public: is_supervisor_or_above(auth.uid())<br>public: is_active = true<br>anon: (is_active IS TRUE)<br>authenticated, service_role: ((true AND (is_active = true)) OR (true AND public.is_supervisor_or_above(( SELECT auth.uid() AS uid)))) | public: is_supervisor_or_above(auth.uid())<br>authenticated, service_role: (true AND public.is_supervisor_or_above(( SELECT auth.uid() AS uid))) | public: is_supervisor_or_above(auth.uid())<br>authenticated, service_role: (true AND public.is_supervisor_or_above(( SELECT auth.uid() AS uid))) | public: is_supervisor_or_above(auth.uid())<br>authenticated, service_role: (true AND public.is_supervisor_or_above(( SELECT auth.uid() AS uid))) |
| `cms_config` | enabled | public: true<br>authenticated: EXISTS ( SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('admin', 'superuser') )<br>public: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (EXISTS ( SELECT 1 FROM public.profiles WHERE ((profiles.id = | authenticated: EXISTS ( SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('admin', 'superuser') )<br>public: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (EXISTS ( SELECT 1 FROM public.profiles WHERE ((profiles.id =  | authenticated: EXISTS ( SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('admin', 'superuser') )<br>public: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (EXISTS ( SELECT 1 FROM public.profiles WHERE ((profiles.id =  | authenticated: EXISTS ( SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('admin', 'superuser') )<br>public: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (EXISTS ( SELECT 1 FROM public.profiles WHERE ((profiles.id =  |
| `cms_sections` | enabled | public: is_supervisor_or_above(auth.uid())<br>public: is_active = true<br>anon: (is_active IS TRUE)<br>authenticated, service_role: ((true AND (is_active = true)) OR (true AND public.is_supervisor_or_above(( SELECT auth.uid() AS uid)))) | public: is_supervisor_or_above(auth.uid())<br>authenticated, service_role: (true AND public.is_supervisor_or_above(( SELECT auth.uid() AS uid))) | public: is_supervisor_or_above(auth.uid())<br>authenticated, service_role: (true AND public.is_supervisor_or_above(( SELECT auth.uid() AS uid))) | public: is_supervisor_or_above(auth.uid())<br>authenticated, service_role: (true AND public.is_supervisor_or_above(( SELECT auth.uid() AS uid))) |
| `collection_item_reactions` | enabled | public: ((EXISTS ( SELECT 1 FROM public.collections c WHERE ((c.id = collection_item_reactions.collection_id) AND (c.is_public = true) AND ( | public: false | — | — |
| `collection_items` | enabled | authenticated: EXISTS ( SELECT 1 FROM collections WHERE collections.id = collection_items.collection_id AND collections.user_id = auth.uid()<br>public: EXISTS ( SELECT 1 FROM public.collections c WHERE c.id = collection_items.collection_id AND c.is_public = true AND c.share_token IS <br>public: ((true AND (EXISTS ( SELECT 1 FROM public.collections c WHERE ((c.id = collection_items.collection_id) AND (c.is_public = true) AND  | authenticated: EXISTS ( SELECT 1 FROM collections WHERE collections.id = collection_items.collection_id AND collections.user_id = auth.uid()<br>public: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (EXISTS ( SELECT 1 FROM public.collections WHERE ((collections | authenticated: EXISTS ( SELECT 1 FROM collections WHERE collections.id = collection_items.collection_id AND collections.user_id = auth.uid()<br>public: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (EXISTS ( SELECT 1 FROM public.collections WHERE ((collections | authenticated: EXISTS ( SELECT 1 FROM collections WHERE collections.id = collection_items.collection_id AND collections.user_id = auth.uid()<br>public: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (EXISTS ( SELECT 1 FROM public.collections WHERE ((collections |
| `collection_items_trash` | enabled | public: (( SELECT auth.uid() AS uid) = user_id) | public: (( SELECT auth.uid() AS uid) = user_id) | — | public: (( SELECT auth.uid() AS uid) = user_id) |
| `collections` | enabled | authenticated: user_id = auth.uid()<br>public: is_public = true AND share_token IS NOT NULL AND (share_expires_at IS NULL OR share_expires_at > now())<br>public: ((true AND ((is_public = true) AND (share_token IS NOT NULL) AND ((share_expires_at IS NULL) OR (share_expires_at > now())))) OR (pg | authenticated: user_id = auth.uid()<br>public: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (user_id = ( SELECT auth.uid() AS uid))) | authenticated: user_id = auth.uid()<br>public: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (user_id = ( SELECT auth.uid() AS uid))) | authenticated: user_id = auth.uid()<br>public: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (user_id = ( SELECT auth.uid() AS uid))) |
| `color_groups` | enabled | public: true<br>public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) |
| `color_nuances` | enabled | public: true<br>public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) |
| `color_variations` | enabled | public: true<br>public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) |
| `companies` | enabled | public: true<br>public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role)<br>public: auth.uid() IS NOT NULL | public: has_role(auth.uid(), 'admin'::app_role)<br>public: auth.uid() IS NOT NULL | public: has_role(auth.uid(), 'admin'::app_role) |
| `company_addresses` | enabled | public: true<br>public: auth.uid() IS NOT NULL | public: auth.uid() IS NOT NULL | public: auth.uid() IS NOT NULL | public: auth.uid() IS NOT NULL |
| `company_contacts` | enabled | public: true<br>public: auth.uid() IS NOT NULL | public: auth.uid() IS NOT NULL | public: auth.uid() IS NOT NULL | public: auth.uid() IS NOT NULL |
| `comparison_reactions` | enabled | public: (EXISTS ( SELECT 1 FROM public.user_comparisons uc WHERE ((uc.id = comparison_reactions.comparison_id) AND (uc.is_public = true) AND | public: false | — | — |
| `component_media` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: true<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS u | authenticated: has_role(auth.uid(), 'admin'::app_role)<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS ui | authenticated: has_role(auth.uid(), 'admin'::app_role)<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS ui | authenticated: has_role(auth.uid(), 'admin'::app_role)<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS ui |
| `connection_test_history` | enabled | authenticated: public.is_dev(( SELECT auth.uid() AS uid)) | service_role: true | — | authenticated: public.is_dev(( SELECT auth.uid() AS uid)) |
| `contact_emails` | enabled | public: true<br>public: auth.uid() IS NOT NULL | public: auth.uid() IS NOT NULL | public: auth.uid() IS NOT NULL | public: auth.uid() IS NOT NULL |
| `contact_phones` | enabled | public: true<br>public: auth.uid() IS NOT NULL | public: auth.uid() IS NOT NULL | public: auth.uid() IS NOT NULL | public: auth.uid() IS NOT NULL |
| `cooperativa_budgets` | enabled | anon: false<br>authenticated: (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) OR public.is_gestor_compras() OR (cooperativa_id = pu<br>authenticated: (public.is_admin(( SELECT auth.uid() AS uid)) OR (cooperativa_id = public.current_user_cooperativa_id())) | anon: false<br>authenticated: (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) OR public.is_gestor_compras())<br>authenticated: (public.is_admin(( SELECT auth.uid() AS uid)) OR (public.has_role(( SELECT auth.uid() AS uid), 'gestor_compras'::public.app_r | anon: false<br>authenticated: (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) OR (public.is_gestor_compras() AND (cooperativa_id = <br>authenticated: (public.is_admin(( SELECT auth.uid() AS uid)) OR (public.has_role(( SELECT auth.uid() AS uid), 'gestor_compras'::public.app_r | anon: false<br>authenticated: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role)<br>authenticated: public.is_admin(( SELECT auth.uid() AS uid)) |
| `cooperativas` | enabled | authenticated: is_admin(auth.uid())<br>authenticated: is_active = true OR is_admin(auth.uid())<br>public: public.has_role(auth.uid(), 'gestor_compras') AND id = public.current_user_cooperativa_id()<br>public: EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'supervisor'))<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS u | authenticated: is_admin(auth.uid())<br>public: EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'supervisor'))<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS u | authenticated: is_admin(auth.uid())<br>public: public.has_role(auth.uid(), 'gestor_compras') AND id = public.current_user_cooperativa_id()<br>public: EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'supervisor'))<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS u | authenticated: is_admin(auth.uid())<br>public: EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'supervisor'))<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS u |
| `cooperativas_parceiras` | enabled | authenticated: (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) OR public.has_role(( SELECT auth.uid() AS uid), 'dev' | authenticated: (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) OR public.has_role(( SELECT auth.uid() AS uid), 'dev' | authenticated: (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) OR public.has_role(( SELECT auth.uid() AS uid), 'dev' | authenticated: (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) OR public.has_role(( SELECT auth.uid() AS uid), 'dev' |
| `cost_centers` | enabled | authenticated: public.user_can_access_cooperativa(cooperativa_id)<br>authenticated: (public.is_admin(( SELECT auth.uid() AS uid)) OR ((public.is_gestor_compras() OR public.user_is_comprador_singular()) AND pub | authenticated: (public.is_admin(( SELECT auth.uid() AS uid)) OR ((public.is_gestor_compras() OR public.user_is_comprador_singular()) AND pub | authenticated: (public.is_admin(( SELECT auth.uid() AS uid)) OR ((public.is_gestor_compras() OR public.user_is_comprador_singular()) AND pub | authenticated: (public.is_admin(( SELECT auth.uid() AS uid)) OR ((public.is_gestor_compras() OR public.user_is_comprador_singular()) AND pub |
| `coupon_redemptions` | enabled | authenticated: public.is_supervisor_or_above(( SELECT auth.uid() AS uid))<br>authenticated: (user_id = ( SELECT auth.uid() AS uid)) | — | — | — |
| `coupons` | enabled | authenticated: (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) OR public.has_role(( SELECT auth.uid() AS uid), 'dev' | authenticated: (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) OR public.has_role(( SELECT auth.uid() AS uid), 'dev' | authenticated: (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) OR public.has_role(( SELECT auth.uid() AS uid), 'dev' | authenticated: (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) OR public.has_role(( SELECT auth.uid() AS uid), 'dev' |
| `custom_kits` | enabled | authenticated: user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role)<br>authenticated: public.has_role(auth.uid(), 'admin'::app_role)<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS u | authenticated: user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role)<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND ((user_id = ( SELECT auth.uid() AS uid))  | authenticated: user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role)<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND ((user_id = ( SELECT auth.uid() AS uid))  | authenticated: user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role)<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND ((user_id = ( SELECT auth.uid() AS uid))  |
| `device_login_notifications` | enabled | public: auth.uid() = user_id<br>authenticated: (user_id = ( SELECT auth.uid() AS uid)) | public: true | — | — |
| `discount_approval_requests` | enabled | authenticated: ((seller_id = ( SELECT auth.uid() AS uid)) OR public.can_manage_quote_scope(( SELECT auth.uid() AS uid), quote_id)) | — | — | — |
| `e2e_cleanup_audit` | enabled | authenticated: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | — | — | — |
| `e2e_cleanup_rate_limit` | enabled | anon: false<br>authenticated: false | anon: false<br>authenticated: false | anon: false<br>authenticated: false | anon: false<br>authenticated: false |
| `entity_versions` | enabled | authenticated: true | authenticated: ((changed_by = ( SELECT auth.uid() AS uid)) OR (changed_by IS NULL)) | — | — |
| `espelho_colaboradores` | enabled | authenticated: true | — | — | — |
| `espelho_fornecedores` | enabled | authenticated: true | — | — | — |
| `espelho_transportadoras` | enabled | authenticated: true | — | — | — |
| `expert_conversations` | enabled | public: seller_id = auth.uid() OR has_role(auth.uid(), 'admin')<br>authenticated: (seller_id = ( SELECT auth.uid() AS uid)) | public: seller_id = auth.uid()<br>authenticated: (seller_id = ( SELECT auth.uid() AS uid)) | public: seller_id = auth.uid() OR has_role(auth.uid(), 'admin')<br>authenticated: (seller_id = ( SELECT auth.uid() AS uid)) | public: seller_id = auth.uid() OR has_role(auth.uid(), 'admin')<br>authenticated: (seller_id = ( SELECT auth.uid() AS uid)) |
| `expert_messages` | enabled | public: EXISTS ( SELECT 1 FROM public.expert_conversations c WHERE c.id = expert_messages.conversation_id AND (c.seller_id = auth.uid() OR h<br>authenticated: (EXISTS ( SELECT 1 FROM public.expert_conversations WHERE ((expert_conversations.id = expert_messages.conversation_id) AND (e | public: EXISTS ( SELECT 1 FROM public.expert_conversations c WHERE c.id = expert_messages.conversation_id AND c.seller_id = auth.uid() )<br>authenticated: (EXISTS ( SELECT 1 FROM public.expert_conversations WHERE ((expert_conversations.id = expert_messages.conversation_id) AND (e | authenticated: (EXISTS ( SELECT 1 FROM public.expert_conversations WHERE ((expert_conversations.id = expert_messages.conversation_id) AND (e | authenticated: (EXISTS ( SELECT 1 FROM public.expert_conversations WHERE ((expert_conversations.id = expert_messages.conversation_id) AND (e |
| `export_audit_log` | enabled | public: is_admin(auth.uid())<br>public: auth.uid() = user_id<br>authenticated, service_role: ((true AND public.is_admin(( SELECT auth.uid() AS uid))) OR (true AND (( SELECT auth.uid() AS uid) = user_id))) | — | — | — |
| `export_jobs` | enabled | public: (( SELECT auth.uid() AS uid) = user_id) | public: (( SELECT auth.uid() AS uid) = user_id) | — | — |
| `external_connections` | enabled | authenticated: public.is_dev(( SELECT auth.uid() AS uid)) | authenticated: public.is_dev(( SELECT auth.uid() AS uid)) | authenticated: public.is_dev(( SELECT auth.uid() AS uid)) | authenticated: public.is_dev(( SELECT auth.uid() AS uid)) |
| `external_connections_sync_log` | enabled | authenticated: public.is_supervisor_or_above(( SELECT auth.uid() AS uid)) | — | — | — |
| `favorite_item_reactions` | enabled | anon, authenticated: EXISTS ( SELECT 1 FROM public.favorite_lists l WHERE l.id = favorite_item_reactions.list_id AND l.shared_token IS NOT N<br>authenticated: EXISTS ( SELECT 1 FROM public.favorite_lists l WHERE l.id = favorite_item_reactions.list_id AND l.user_id = auth.uid() )<br>authenticated: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: ((EXISTS ( SELECT 1 FROM public.favorite_lists owned_list WHERE ((owned_list.id = favorite_item_reactions.list_id) AND (owned | anon, authenticated: EXISTS ( SELECT 1 FROM public.favorite_lists l WHERE l.id = favorite_item_reactions.list_id AND l.shared_token IS NOT N | — | authenticated: EXISTS ( SELECT 1 FROM public.favorite_lists l WHERE l.id = favorite_item_reactions.list_id AND l.user_id = auth.uid() )<br>public: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (EXISTS ( SELECT 1 FROM public.favorite_lists l WHERE ((l.id = |
| `favorite_items` | enabled | authenticated: user_id = auth.uid()<br>authenticated: has_role(auth.uid(), 'admin'::app_role)<br>anon, authenticated: EXISTS ( SELECT 1 FROM public.favorite_lists l WHERE l.id = favorite_items.list_id AND l.shared_token IS NOT NULL AND (<br>authenticated: ((user_id = ( SELECT auth.uid() AS uid)) OR public.is_admin(auth.uid())) | authenticated: user_id = auth.uid()<br>public: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (user_id = ( SELECT auth.uid() AS uid))) | authenticated: user_id = auth.uid()<br>public: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (user_id = ( SELECT auth.uid() AS uid))) | authenticated: user_id = auth.uid()<br>public: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (user_id = ( SELECT auth.uid() AS uid))) |
| `favorite_items_trash` | enabled | authenticated: (user_id = ( SELECT auth.uid() AS uid)) | authenticated: (user_id = ( SELECT auth.uid() AS uid)) | authenticated: (user_id = ( SELECT auth.uid() AS uid)) | authenticated: (user_id = ( SELECT auth.uid() AS uid)) |
| `favorite_lists` | enabled | authenticated: user_id = auth.uid()<br>authenticated: has_role(auth.uid(), 'admin'::app_role)<br>anon, authenticated: shared_token IS NOT NULL AND (shared_expires_at IS NULL OR shared_expires_at > now())<br>authenticated: ((user_id = ( SELECT auth.uid() AS uid)) OR public.is_admin(auth.uid())) | authenticated: user_id = auth.uid()<br>public: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (user_id = ( SELECT auth.uid() AS uid))) | authenticated: user_id = auth.uid()<br>public: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (user_id = ( SELECT auth.uid() AS uid))) | authenticated: user_id = auth.uid()<br>public: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (user_id = ( SELECT auth.uid() AS uid))) |
| `feature_flags` | enabled | public: true | — | — | — |
| `file_scan_logs` | enabled | authenticated: (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) OR public.has_role(( SELECT auth.uid() AS uid), 'dev' | — | — | — |
| `follow_up_reminders` | enabled | authenticated: (seller_id = ( SELECT auth.uid() AS uid)) | authenticated: (seller_id = ( SELECT auth.uid() AS uid)) | authenticated: (seller_id = ( SELECT auth.uid() AS uid)) | authenticated: (seller_id = ( SELECT auth.uid() AS uid)) |
| `future_stock_entries` | enabled | authenticated: true<br>authenticated: EXISTS ( SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role IN ('admin', 'manager') ) | authenticated: EXISTS ( SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role IN ('admin', 'manager') )<br>authenticated: EXISTS ( SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role IN ('admin', 'manager', 'vendedor') ) | authenticated: EXISTS ( SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role IN ('admin', 'manager') ) | authenticated: EXISTS ( SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role IN ('admin', 'manager') ) |
| `generated_mockups` | enabled | authenticated: (seller_id = ( SELECT auth.uid() AS uid)) | authenticated: (seller_id = ( SELECT auth.uid() AS uid)) | public: seller_id = auth.uid()<br>authenticated: (seller_id = ( SELECT auth.uid() AS uid)) | authenticated: (seller_id = ( SELECT auth.uid() AS uid)) |
| `geo_allowed_countries` | enabled | public: true<br>public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) |
| `hardening_health_snapshots` | enabled | authenticated: public.is_dev(( SELECT auth.uid() AS uid)) | — | — | — |
| `health_probe_runs` | enabled | authenticated: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | — | — | — |
| `inbound_webhook_endpoints` | enabled | authenticated, service_role: public.is_admin(( SELECT auth.uid() AS uid)) | authenticated, service_role: public.is_admin(( SELECT auth.uid() AS uid)) | authenticated, service_role: public.is_admin(( SELECT auth.uid() AS uid)) | authenticated, service_role: public.is_admin(( SELECT auth.uid() AS uid)) |
| `inbound_webhook_events` | enabled | authenticated, service_role: public.is_admin(( SELECT auth.uid() AS uid)) | — | — | authenticated, service_role: public.is_admin(( SELECT auth.uid() AS uid)) |
| `industry_recommendation_products` | enabled | authenticated: public.is_supervisor_or_above(( SELECT auth.uid() AS uid))<br>authenticated: true | authenticated: public.is_supervisor_or_above(( SELECT auth.uid() AS uid)) | authenticated: public.is_supervisor_or_above(( SELECT auth.uid() AS uid)) | authenticated: public.is_supervisor_or_above(( SELECT auth.uid() AS uid)) |
| `industry_recommendations` | enabled | authenticated: public.is_supervisor_or_above(( SELECT auth.uid() AS uid))<br>authenticated: (is_active OR is_fallback) | authenticated: public.is_supervisor_or_above(( SELECT auth.uid() AS uid)) | authenticated: public.is_supervisor_or_above(( SELECT auth.uid() AS uid)) | authenticated: public.is_supervisor_or_above(( SELECT auth.uid() AS uid)) |
| `integration_credentials` | enabled | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'dev'::public.app_role)<br>authenticated: public.is_admin(( SELECT auth.uid() AS uid)) | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'dev'::public.app_role)<br>authenticated: public.is_admin(( SELECT auth.uid() AS uid)) | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'dev'::public.app_role)<br>authenticated: public.is_admin(( SELECT auth.uid() AS uid)) | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'dev'::public.app_role)<br>authenticated: public.is_admin(( SELECT auth.uid() AS uid)) |
| `ip_access_control` | enabled | authenticated: public.is_dev(( SELECT auth.uid() AS uid))<br>service_role: true | authenticated: public.is_dev(( SELECT auth.uid() AS uid))<br>service_role: true | authenticated: public.is_dev(( SELECT auth.uid() AS uid))<br>service_role: true | authenticated: public.is_dev(( SELECT auth.uid() AS uid))<br>service_role: true |
| `ip_whitelist` | enabled | public: public.can_manage(auth.uid())<br>authenticated, service_role: public.can_manage(( SELECT auth.uid() AS uid)) | public: public.can_manage(auth.uid())<br>authenticated, service_role: public.can_manage(( SELECT auth.uid() AS uid)) | public: public.can_manage(auth.uid())<br>authenticated, service_role: public.can_manage(( SELECT auth.uid() AS uid)) | public: public.can_manage(auth.uid())<br>authenticated, service_role: public.can_manage(( SELECT auth.uid() AS uid)) |
| `kit_collaborators` | enabled | authenticated, service_role: (public.is_kit_owner(kit_id, ( SELECT auth.uid() AS uid)) OR (user_id = ( SELECT auth.uid() AS uid)) OR public. | authenticated, service_role: public.is_kit_owner(kit_id, ( SELECT auth.uid() AS uid)) | authenticated, service_role: public.is_kit_owner(kit_id, ( SELECT auth.uid() AS uid)) | authenticated, service_role: public.is_kit_owner(kit_id, ( SELECT auth.uid() AS uid)) |
| `kit_comments` | enabled | authenticated, service_role: (public.is_kit_owner(kit_id, ( SELECT auth.uid() AS uid)) OR public.is_kit_collaborator(kit_id, ( SELECT auth.u | authenticated, service_role: ((author_id = ( SELECT auth.uid() AS uid)) AND (public.is_kit_owner(kit_id, ( SELECT auth.uid() AS uid)) OR pub | authenticated, service_role: ((author_id = ( SELECT auth.uid() AS uid)) OR public.is_admin(( SELECT auth.uid() AS uid))) | authenticated, service_role: ((author_id = ( SELECT auth.uid() AS uid)) OR public.is_admin(( SELECT auth.uid() AS uid))) |
| `kit_share_tokens` | enabled | authenticated: (seller_id = ( SELECT auth.uid() AS uid)) | authenticated: (seller_id = ( SELECT auth.uid() AS uid)) | authenticated: (seller_id = ( SELECT auth.uid() AS uid)) | authenticated: (seller_id = ( SELECT auth.uid() AS uid)) |
| `kit_templates` | enabled | authenticated: ((is_active = true) OR public.is_admin(( SELECT auth.uid() AS uid))) | authenticated: public.is_admin(( SELECT auth.uid() AS uid)) | authenticated: public.is_admin(( SELECT auth.uid() AS uid)) | authenticated: public.is_admin(( SELECT auth.uid() AS uid)) |
| `kit_variants` | enabled | authenticated, service_role: ((EXISTS ( SELECT 1 FROM public.custom_kits k WHERE ((k.id = kit_variants.kit_master_id) AND (k.user_id = ( SEL | public: (EXISTS ( SELECT 1 FROM public.custom_kits k WHERE ((k.id = kit_variants.kit_master_id) AND (k.user_id = ( SELECT auth.uid() AS uid) | public: (EXISTS ( SELECT 1 FROM public.custom_kits k WHERE ((k.id = kit_variants.kit_master_id) AND (k.user_id = ( SELECT auth.uid() AS uid) | public: (EXISTS ( SELECT 1 FROM public.custom_kits k WHERE ((k.id = kit_variants.kit_master_id) AND (k.user_id = ( SELECT auth.uid() AS uid) |
| `limit_increase_requests` | enabled | authenticated: ((requested_by = ( SELECT auth.uid() AS uid)) OR public.is_admin(( SELECT auth.uid() AS uid)) OR (public.has_role(( SELECT au<br>authenticated: (public.is_admin(( SELECT auth.uid() AS uid)) OR ((pa_id = public.current_user_pa_id()) AND (public.has_role(( SELECT auth.ui | authenticated: ((requested_by = ( SELECT auth.uid() AS uid)) AND (status = 'pending'::text) AND (approved_by IS NULL) AND (rejection_reason <br>authenticated: ((requested_by = ( SELECT auth.uid() AS uid)) AND (status = 'pending'::text) AND (approved_by IS NULL) AND (rejection_reason  | — | — |
| `login_attempts` | enabled | public: auth.uid() = user_id OR has_role(auth.uid(), 'admin'::app_role)<br>authenticated: public.is_admin(( SELECT auth.uid() AS uid))<br>authenticated: (user_id = ( SELECT auth.uid() AS uid)) | public: true<br>service_role: true | — | — |
| `logistics_tracking` | enabled | authenticated: true | authenticated: public.has_role(auth.uid(), 'vendedor') OR public.has_role(auth.uid(), 'admin') | — | — |
| `magic_up_brand_kits` | enabled | authenticated: (( SELECT auth.uid() AS uid) = user_id) | authenticated: (( SELECT auth.uid() AS uid) = user_id) | authenticated: (( SELECT auth.uid() AS uid) = user_id) | authenticated: (( SELECT auth.uid() AS uid) = user_id) |
| `magic_up_campaigns` | enabled | authenticated: (( SELECT auth.uid() AS uid) = user_id) | authenticated: (( SELECT auth.uid() AS uid) = user_id) | authenticated: (( SELECT auth.uid() AS uid) = user_id) | authenticated: (( SELECT auth.uid() AS uid) = user_id) |
| `magic_up_comments` | enabled | authenticated: (( SELECT auth.uid() AS uid) = user_id) | authenticated: ((( SELECT auth.uid() AS uid) = user_id) AND (EXISTS ( SELECT 1 FROM public.magic_up_generations g WHERE ((g.id = magic_up_co | authenticated: (( SELECT auth.uid() AS uid) = user_id) | authenticated: (( SELECT auth.uid() AS uid) = user_id) |
| `magic_up_generations` | enabled | public: auth.uid() = user_id<br>authenticated: (user_id = ( SELECT auth.uid() AS uid)) | public: auth.uid() = user_id<br>authenticated: (user_id = ( SELECT auth.uid() AS uid)) | public: auth.uid() = user_id<br>authenticated: (user_id = ( SELECT auth.uid() AS uid)) | public: auth.uid() = user_id<br>authenticated: (user_id = ( SELECT auth.uid() AS uid)) |
| `magic_up_public_shares` | enabled | authenticated: (( SELECT auth.uid() AS uid) = user_id) | authenticated: (( SELECT auth.uid() AS uid) = user_id) | authenticated: (( SELECT auth.uid() AS uid) = user_id) | authenticated: (( SELECT auth.uid() AS uid) = user_id) |
| `magic_up_reactions` | enabled | authenticated: (( SELECT auth.uid() AS uid) = user_id) | authenticated: ((( SELECT auth.uid() AS uid) = user_id) AND (EXISTS ( SELECT 1 FROM public.magic_up_generations g WHERE ((g.id = magic_up_re | authenticated: (( SELECT auth.uid() AS uid) = user_id) | authenticated: (( SELECT auth.uid() AS uid) = user_id) |
| `manager_notification_config` | enabled | public: (( SELECT auth.uid() AS uid) = user_id) | public: (( SELECT auth.uid() AS uid) = user_id) | public: (( SELECT auth.uid() AS uid) = user_id) | public: (( SELECT auth.uid() AS uid) = user_id) |
| `mcp_access_violations` | enabled | authenticated: public.is_admin(( SELECT auth.uid() AS uid)) | — | — | — |
| `mcp_api_keys` | enabled | authenticated: public.is_dev(( SELECT auth.uid() AS uid)) | authenticated: false | authenticated: false | authenticated: false |
| `mcp_full_grantors` | enabled | authenticated: public.is_admin_strict(auth.uid())<br>authenticated: public.is_dev(auth.uid())<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin_strict(( SELECT auth.uid | authenticated: public.is_admin_strict(auth.uid())<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin_strict(( SELECT auth.uid( | authenticated: public.is_admin_strict(auth.uid())<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin_strict(( SELECT auth.uid( | authenticated: public.is_admin_strict(auth.uid())<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin_strict(( SELECT auth.uid( |
| `mcp_key_auto_revocations` | enabled | authenticated, service_role: public.is_dev(( SELECT auth.uid() AS uid)) | — | — | — |
| `mockup_drafts` | enabled | authenticated: (user_id = ( SELECT auth.uid() AS uid)) | authenticated: (user_id = ( SELECT auth.uid() AS uid)) | authenticated: (user_id = ( SELECT auth.uid() AS uid)) | authenticated: (user_id = ( SELECT auth.uid() AS uid)) |
| `mockup_prompt_configs` | enabled | public: public.can_manage(auth.uid())<br>public: auth.uid() IS NOT NULL AND is_active = true<br>authenticated, service_role: public.is_admin(( SELECT auth.uid() AS uid)) | public: public.can_manage(auth.uid())<br>authenticated, service_role: public.is_admin(( SELECT auth.uid() AS uid)) | public: public.can_manage(auth.uid())<br>authenticated, service_role: public.is_admin(( SELECT auth.uid() AS uid)) | public: public.can_manage(auth.uid())<br>authenticated, service_role: public.is_admin(( SELECT auth.uid() AS uid)) |
| `mockup_prompt_history` | enabled | public: public.can_manage(auth.uid())<br>public: auth.uid() IS NOT NULL<br>authenticated, service_role: public.is_admin(( SELECT auth.uid() AS uid)) | public: public.can_manage(auth.uid())<br>authenticated, service_role: public.is_admin(( SELECT auth.uid() AS uid)) | public: public.can_manage(auth.uid()) | public: public.can_manage(auth.uid()) |
| `mockup_templates` | enabled | public: auth.uid() = user_id<br>public: (( SELECT auth.uid() AS uid) = user_id) | public: auth.uid() = user_id<br>public: (( SELECT auth.uid() AS uid) = user_id) | public: auth.uid() = user_id<br>public: (( SELECT auth.uid() AS uid) = user_id) | public: auth.uid() = user_id<br>public: (( SELECT auth.uid() AS uid) = user_id) |
| `monthly_health_reports` | enabled | authenticated: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | — | — | — |
| `newsletter_subscribers` | enabled | public: is_supervisor_or_above(auth.uid())<br>authenticated, service_role: (true AND public.is_supervisor_or_above(( SELECT auth.uid() AS uid))) | public: is_supervisor_or_above(auth.uid())<br>public: true<br>anon: true<br>authenticated, service_role: ((true AND true) OR (true AND public.is_supervisor_or_above(( SELECT auth.uid() AS uid)))) | public: is_supervisor_or_above(auth.uid())<br>authenticated, service_role: (true AND public.is_supervisor_or_above(( SELECT auth.uid() AS uid))) | public: is_supervisor_or_above(auth.uid())<br>authenticated, service_role: (true AND public.is_supervisor_or_above(( SELECT auth.uid() AS uid))) |
| `notification_channels` | enabled | authenticated: public.is_admin(auth.uid())<br>authenticated: true<br>authenticated, service_role: public.is_admin(( SELECT auth.uid() AS uid)) | authenticated: public.is_admin(auth.uid())<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS ui | authenticated: public.is_admin(auth.uid())<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS ui | authenticated: public.is_admin(auth.uid())<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS ui |
| `notification_digests` | enabled | public: (( SELECT auth.uid() AS uid) = user_id) | — | — | — |
| `notification_logs` | enabled | public: (( SELECT auth.uid() AS uid) = user_id) | — | — | — |
| `notification_preferences` | enabled | authenticated: (user_id = ( SELECT auth.uid() AS uid)) | authenticated: (user_id = ( SELECT auth.uid() AS uid)) | authenticated: (user_id = ( SELECT auth.uid() AS uid)) | authenticated: (user_id = ( SELECT auth.uid() AS uid)) |
| `notification_templates` | enabled | authenticated: public.is_admin(( SELECT auth.uid() AS uid)) | authenticated: public.is_admin(( SELECT auth.uid() AS uid)) | authenticated: public.is_admin(( SELECT auth.uid() AS uid)) | authenticated: public.is_admin(( SELECT auth.uid() AS uid)) |
| `notifications` | enabled | public: auth.uid() = user_id<br>public: (( SELECT auth.uid() AS uid) = user_id) | public: true<br>authenticated: (user_id = ( SELECT auth.uid() AS uid)) | public: auth.uid() = user_id<br>public: (( SELECT auth.uid() AS uid) = user_id) | public: auth.uid() = user_id<br>public: (( SELECT auth.uid() AS uid) = user_id) |
| `optimization_logs` | enabled | public: true | — | — | — |
| `optimization_queue` | enabled | authenticated: public.is_dev(( SELECT auth.uid() AS uid)) | authenticated: public.is_dev(( SELECT auth.uid() AS uid)) | authenticated: public.is_dev(( SELECT auth.uid() AS uid)) | authenticated: public.is_dev(( SELECT auth.uid() AS uid)) |
| `optimization_queue_runs` | enabled | authenticated: public.is_admin(( SELECT auth.uid() AS uid)) | authenticated: public.is_admin(( SELECT auth.uid() AS uid)) | authenticated: public.is_admin(( SELECT auth.uid() AS uid)) | authenticated: public.is_admin(( SELECT auth.uid() AS uid)) |
| `order_approval_history` | enabled | authenticated: ((EXISTS ( SELECT 1 FROM public.orders o WHERE ((o.id = order_approval_history.order_id) AND ((o.seller_id = ( SELECT auth.ui | public: (( SELECT auth.uid() AS uid) = approver_id) | — | — |
| `order_audit_events` | enabled | anon: false<br>authenticated: has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'dev'::app_role) OR EXISTS (SELECT 1 FROM public.orders o WHERE<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'anon'::name, 'member'::text) AND false) OR (pg_has_role(CURRENT_USER, 'authenticat<br>authenticated: ((EXISTS ( SELECT 1 FROM public.orders o WHERE ((o.id = order_audit_events.order_id) AND ((o.seller_id = ( SELECT auth.uid()  | authenticated: false<br>anon: false<br>public: auth.role() = 'authenticated'<br>public: ((true AND (( SELECT auth.role() AS role) = 'authenticated'::text)) OR (pg_has_role(CURRENT_USER, 'anon'::name, 'member'::text) AND  | anon: false<br>public: (pg_has_role(CURRENT_USER, 'anon'::name, 'member'::text) AND false) | anon: false<br>public: false<br>public: ((true AND false) OR (pg_has_role(CURRENT_USER, 'anon'::name, 'member'::text) AND false)) |
| `order_comments` | enabled | anon: false<br>authenticated: (EXISTS ( SELECT 1 FROM public.orders o WHERE ((o.id = order_comments.order_id) AND (public.can_view_all_sales() OR (public.h | anon: false<br>authenticated: (public.is_order_owner_or_admin(order_id) AND (author_id = ( SELECT auth.uid() AS uid))) | anon: false<br>authenticated: (author_id = ( SELECT auth.uid() AS uid)) | authenticated: ((author_id = ( SELECT auth.uid() AS uid)) OR public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) OR publi<br>anon: false |
| `order_consolidation_orders` | enabled | authenticated: public.sicoob_current_actor_can_view_all_consolidation(consolidation_id) | — | — | — |
| `order_consolidations` | enabled | authenticated: ((vendedor_id = ( SELECT auth.uid() AS uid)) OR public.sicoob_current_actor_can_manage_consolidation(singular_id) OR public.s | — | — | — |
| `order_duplicate_requests` | enabled | public: false | public: false | public: false | public: false |
| `order_history` | enabled | public: EXISTS ( SELECT 1 FROM public.orders o WHERE o.id = order_history.order_id AND (o.seller_id = auth.uid() OR has_role(auth.uid(), 'ad | public: EXISTS ( SELECT 1 FROM public.orders o WHERE o.id = order_history.order_id AND (o.seller_id = auth.uid() OR has_role(auth.uid(), 'ad | — | — |
| `order_invoices` | enabled | authenticated: public.is_order_owner_or_admin(order_id)<br>anon: false<br>authenticated: EXISTS ( SELECT 1 FROM public.orders o WHERE o.id = order_invoices.order_id AND (o.seller_id = auth.uid() OR o.organization_i<br>authenticated: public.is_admin(auth.uid())<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS u | authenticated: public.is_order_owner_or_admin(order_id)<br>anon: false<br>authenticated: public.is_admin(auth.uid())<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS u | authenticated: public.is_order_owner_or_admin(order_id)<br>anon: false<br>authenticated: public.is_admin(auth.uid())<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS u | authenticated: public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'dev'::app_role)<br>anon: false<br>authenticated: public.is_admin(auth.uid())<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS u |
| `order_items` | enabled | public: EXISTS ( SELECT 1 FROM public.orders o WHERE o.id = order_items.order_id AND (o.seller_id = auth.uid() OR has_role(auth.uid(), 'admi<br>public: EXISTS ( SELECT 1 FROM public.orders o WHERE o.id = order_items.order_id AND (o.seller_id = auth.uid() OR has_role(auth.uid(), 'admi<br>authenticated: (public.can_view_all_sales() OR (EXISTS ( SELECT 1 FROM public.orders o WHERE ((o.id = order_items.order_id) AND ((o.seller_i | public: EXISTS ( SELECT 1 FROM public.orders o WHERE o.id = order_items.order_id AND (o.seller_id = auth.uid() OR has_role(auth.uid(), 'admi<br>authenticated: (public.can_view_all_sales() OR (EXISTS ( SELECT 1 FROM public.orders o WHERE ((o.id = order_items.order_id) AND (o.seller_id | public: EXISTS ( SELECT 1 FROM public.orders o WHERE o.id = order_items.order_id AND (o.seller_id = auth.uid() OR has_role(auth.uid(), 'admi<br>authenticated: (public.can_view_all_sales() OR (EXISTS ( SELECT 1 FROM public.orders o WHERE ((o.id = order_items.order_id) AND ((o.seller_i | public: EXISTS ( SELECT 1 FROM public.orders o WHERE o.id = order_items.order_id AND (o.seller_id = auth.uid() OR has_role(auth.uid(), 'admi<br>authenticated: (public.can_view_all_sales() OR (EXISTS ( SELECT 1 FROM public.orders o WHERE ((o.id = order_items.order_id) AND (o.seller_id |
| `order_logistics` | enabled | authenticated: EXISTS ( SELECT 1 FROM public.orders o WHERE o.id = order_logistics.order_id AND (o.seller_id = auth.uid() OR o.organization_<br>authenticated: public.is_admin(auth.uid())<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS u | authenticated: public.is_admin(auth.uid())<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS ui | authenticated: public.is_admin(auth.uid())<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS ui | authenticated: public.is_admin(auth.uid())<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS ui |
| `order_logistics_tracking` | enabled | anon: false<br>authenticated: public.is_order_owner_or_admin(order_id) | anon: false<br>authenticated: public.is_order_owner_or_admin(order_id) | anon: false<br>authenticated: public.is_order_owner_or_admin(order_id) | authenticated: (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) OR public.has_role(( SELECT auth.uid() AS uid), 'dev'<br>anon: false |
| `order_payments` | enabled | authenticated: public.is_order_owner_or_admin(order_id)<br>anon: false<br>public: EXISTS ( SELECT 1 FROM public.profiles WHERE id = auth.uid() AND (role IN ('supervisor', 'dev', 'admin', 'manager')) )<br>authenticated: EXISTS ( SELECT 1 FROM public.orders o WHERE o.id = order_payments.order_id AND (o.seller_id = auth.uid() OR o.organization_i<br>authenticated: public.is_admin(auth.uid())<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS u | authenticated: public.is_order_owner_or_admin(order_id)<br>anon: false<br>authenticated: public.is_admin(auth.uid())<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS u | authenticated: public.is_order_owner_or_admin(order_id)<br>anon: false<br>authenticated: public.is_admin(auth.uid())<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS u | authenticated: public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'dev'::app_role)<br>anon: false<br>authenticated: public.is_admin(auth.uid())<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS u |
| `order_pilot_approvals` | enabled | anon: false<br>authenticated: public.is_order_owner_or_admin(order_id) | anon: false<br>authenticated: public.is_order_owner_or_admin(order_id) | anon: false<br>authenticated: public.is_order_owner_or_admin(order_id) | authenticated: (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) OR public.has_role(( SELECT auth.uid() AS uid), 'dev'<br>anon: false |
| `order_template_items` | enabled | anon: false<br>authenticated: (EXISTS ( SELECT 1 FROM public.order_templates t WHERE ((t.id = order_template_items.template_id) AND ((t.user_id = ( SELECT  | anon: false<br>authenticated: (EXISTS ( SELECT 1 FROM public.order_templates t WHERE ((t.id = order_template_items.template_id) AND (t.user_id = ( SELECT a | anon: false<br>authenticated: (EXISTS ( SELECT 1 FROM public.order_templates t WHERE ((t.id = order_template_items.template_id) AND (t.user_id = ( SELECT a | authenticated: (EXISTS ( SELECT 1 FROM public.order_templates t WHERE ((t.id = order_template_items.template_id) AND (t.user_id = ( SELECT a<br>anon: false |
| `order_templates` | enabled | anon: false<br>authenticated: ((user_id = ( SELECT auth.uid() AS uid)) OR public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) OR public. | anon: false<br>authenticated: (user_id = ( SELECT auth.uid() AS uid)) | anon: false<br>authenticated: (user_id = ( SELECT auth.uid() AS uid)) | authenticated: (user_id = ( SELECT auth.uid() AS uid))<br>anon: false |
| `orders` | enabled | public: seller_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role)<br>authenticated: (public.can_view_all_sales() OR (public.has_role(( SELECT auth.uid() AS uid), 'supervisor'::public.app_role) AND ((organizati | public: seller_id = auth.uid()<br>authenticated: (public.can_view_all_sales() OR (seller_id = ( SELECT auth.uid() AS uid))) | public: seller_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role)<br>authenticated: (public.can_view_all_sales() OR (public.has_role(( SELECT auth.uid() AS uid), 'supervisor'::public.app_role) AND ((organizati | public: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: (public.can_view_all_sales() OR (seller_id = ( SELECT auth.uid() AS uid))) |
| `organization_members` | enabled | authenticated: (organization_id IN ( SELECT public.get_user_org_ids(( SELECT auth.uid() AS uid)) AS get_user_org_ids)) | authenticated: public.has_org_role(( SELECT auth.uid() AS uid), organization_id, 'owner'::public.org_role) | authenticated: public.has_org_role(( SELECT auth.uid() AS uid), organization_id, 'owner'::public.org_role) | authenticated: (public.has_org_role(( SELECT auth.uid() AS uid), organization_id, 'owner'::public.org_role) OR (user_id = ( SELECT auth.uid( |
| `organizations` | enabled | authenticated: (id IN ( SELECT public.get_user_org_ids(( SELECT auth.uid() AS uid)) AS get_user_org_ids)) | authenticated: (( SELECT auth.uid() AS uid) IS NOT NULL) | authenticated: public.has_org_role(( SELECT auth.uid() AS uid), id, 'owner'::public.org_role) | — |
| `outbound_webhooks` | enabled | authenticated, service_role: public.is_admin(( SELECT auth.uid() AS uid)) | authenticated, service_role: public.is_admin(( SELECT auth.uid() AS uid)) | authenticated, service_role: public.is_admin(( SELECT auth.uid() AS uid)) | authenticated, service_role: public.is_admin(( SELECT auth.uid() AS uid)) |
| `ownership_audit_reports` | enabled | authenticated, service_role: (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) OR public.has_role(( SELECT auth.uid()  | authenticated, service_role: (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) OR public.has_role(( SELECT auth.uid()  | — | authenticated, service_role: (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) OR public.has_role(( SELECT auth.uid()  |
| `ownership_repair_logs` | enabled | authenticated: (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) OR public.has_role(( SELECT auth.uid() AS uid), 'dev' | — | — | — |
| `pa_budget_adjustments` | enabled | anon: false<br>authenticated: (EXISTS ( SELECT 1 FROM public.pa_budgets b WHERE (b.id = pa_budget_adjustments.pa_budget_id))) | anon: false | anon: false | anon: false |
| `pa_budget_allocations` | enabled | authenticated: public.sicoob_current_actor_can_read_order(order_id) | authenticated: (public.pa_budget_allocation_write_ok(order_id) AND ((cost_center_id IS NULL) OR (EXISTS ( SELECT 1 FROM ((public.cost_center | authenticated: public.pa_budget_allocation_write_ok(order_id) | authenticated: public.pa_budget_allocation_write_ok(order_id) |
| `pa_budget_entries` | enabled | authenticated: public.user_can_access_pa(pa_id) | authenticated: (public.user_can_access_pa(pa_id) AND (public.is_admin(( SELECT auth.uid() AS uid)) OR public.is_gestor_compras()) AND (actor | — | — |
| `pa_budgets` | enabled | authenticated: public.has_role(auth.uid(), 'admin') OR public.is_gestor_compras() OR pa_id = public.current_user_pa_id()<br>public: EXISTS ( SELECT 1 FROM public.postos_atendimento pa WHERE pa.id = pa_budgets.pa_id AND pa.cooperativa_id = public.current_user_coope<br>authenticated: EXISTS ( SELECT 1 FROM public.postos_atendimento pa WHERE pa.id = pa_budgets.pa_id AND pa.cooperativa_id = public.current_use<br>authenticated: public.has_role(auth.uid(), 'admin')<br>authenticated: public.has_role(auth.uid(), 'gestor_compras') AND singular_id = public.get_user_singular_id()<br>authenticated: public.has_role(auth.uid(), 'gerente_pa') AND pa_id = public.get_user_pa_id()<br>authenticated: (public.is_admin(( SELECT auth.uid() AS uid)) OR (public.has_role(( SELECT auth.uid() AS uid), 'gestor_compras'::public.app_r<br>anon: false<br>authenticated: ((public.has_role(( SELECT auth.uid() AS uid), 'comprador_pac'::public.app_role) AND (pa_id = public.current_user_pa_id())) O<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (EXISTS ( SELECT 1 FROM public.postos_at | authenticated: public.has_role(auth.uid(), 'admin') OR public.is_gestor_compras()<br>authenticated: EXISTS ( SELECT 1 FROM public.postos_atendimento pa WHERE pa.id = pa_budgets.pa_id AND pa.cooperativa_id = public.current_use<br>authenticated: public.has_role(auth.uid(), 'admin')<br>authenticated: public.has_role(auth.uid(), 'gestor_compras') AND singular_id = public.get_user_singular_id()<br>authenticated: (public.is_admin(( SELECT auth.uid() AS uid)) OR (public.has_role(( SELECT auth.uid() AS uid), 'gestor_compras'::public.app_r<br>anon: false<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (EXISTS ( SELECT 1 FROM public.postos_at | authenticated: public.has_role(auth.uid(), 'admin') OR public.is_gestor_compras()<br>authenticated: public.is_gerente_pa() AND pa_id = (SELECT p.pa_id FROM public.profiles p WHERE p.user_id = auth.uid())<br>authenticated: EXISTS ( SELECT 1 FROM public.postos_atendimento pa WHERE pa.id = pa_budgets.pa_id AND pa.cooperativa_id = public.current_use<br>authenticated: public.has_role(auth.uid(), 'admin')<br>authenticated: public.has_role(auth.uid(), 'gestor_compras') AND singular_id = public.get_user_singular_id()<br>authenticated: (public.is_admin(( SELECT auth.uid() AS uid)) OR (public.has_role(( SELECT auth.uid() AS uid), 'gestor_compras'::public.app_r<br>anon: false | authenticated: public.has_role(auth.uid(), 'admin')<br>authenticated: EXISTS ( SELECT 1 FROM public.postos_atendimento pa WHERE pa.id = pa_budgets.pa_id AND pa.cooperativa_id = public.current_use<br>authenticated: public.has_role(auth.uid(), 'admin')<br>authenticated: public.has_role(auth.uid(), 'gestor_compras') AND singular_id = public.get_user_singular_id()<br>authenticated: public.is_admin(( SELECT auth.uid() AS uid))<br>anon: false<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (EXISTS ( SELECT 1 FROM public.postos_at |
| `pa_category_thresholds` | enabled | authenticated: public.is_admin(auth.uid())<br>authenticated: true<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS u | authenticated: public.is_admin(auth.uid())<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS ui | authenticated: public.is_admin(auth.uid())<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS ui | authenticated: public.is_admin(auth.uid())<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS ui |
| `pa_notification_settings` | enabled | public: EXISTS ( SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.pa_id = pa_notification_settings.pa_id AND (profi<br>authenticated: (public.is_admin(( SELECT auth.uid() AS uid)) AND ((( SELECT auth.jwt() AS jwt) ->> 'aal'::text) = 'aal2'::text))<br>authenticated, service_role: ((true AND public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role)) OR (true AND (EXISTS ( SELEC<br>authenticated: (public.is_supervisor_or_above(( SELECT auth.uid() AS uid)) OR (public.is_gerente_pa() AND (pa_id = public.current_user_pa_id | authenticated: (public.is_admin(( SELECT auth.uid() AS uid)) AND ((( SELECT auth.jwt() AS jwt) ->> 'aal'::text) = 'aal2'::text))<br>authenticated, service_role: (true AND public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role)) | authenticated: (public.is_admin(( SELECT auth.uid() AS uid)) AND ((( SELECT auth.jwt() AS jwt) ->> 'aal'::text) = 'aal2'::text))<br>authenticated, service_role: (true AND public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role)) | authenticated: (public.is_admin(( SELECT auth.uid() AS uid)) AND ((( SELECT auth.jwt() AS jwt) ->> 'aal'::text) = 'aal2'::text))<br>authenticated, service_role: (true AND public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role)) |
| `pa_singularidades` | enabled | public: true<br>public: EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role IN ('admin', 'dev'))<br>authenticated: public.is_supervisor_or_above((SELECT auth.uid()))<br>public: (EXISTS ( SELECT 1 FROM public.user_roles WHERE ((user_roles.user_id = ( SELECT auth.uid() AS uid)) AND (user_roles.role = ANY (ARRA | public: EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role IN ('admin', 'dev'))<br>public: (true AND (EXISTS ( SELECT 1 FROM public.user_roles WHERE ((user_roles.user_id = ( SELECT auth.uid() AS uid)) AND (user_roles.role = | public: EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role IN ('admin', 'dev'))<br>public: (true AND (EXISTS ( SELECT 1 FROM public.user_roles WHERE ((user_roles.user_id = ( SELECT auth.uid() AS uid)) AND (user_roles.role = | public: EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role IN ('admin', 'dev'))<br>public: (true AND (EXISTS ( SELECT 1 FROM public.user_roles WHERE ((user_roles.user_id = ( SELECT auth.uid() AS uid)) AND (user_roles.role = |
| `password_reset_requests` | enabled | public: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role)<br>authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'dev'::app_role)<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (public.has_role(( SELECT auth.uid() AS u | public: true<br>anon, authenticated: status = 'pending' AND reviewed_at IS NULL AND reviewed_by IS NULL AND user_id IS NULL<br>authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'dev'::app_role)<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (public.has_role(( SELECT auth.uid() AS  | public: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role)<br>authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'dev'::app_role)<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (public.has_role(( SELECT auth.uid() AS u | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'dev'::app_role)<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (public.has_role(( SELECT auth.uid() AS u |
| `permissions` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: true<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS u | authenticated: has_role(auth.uid(), 'admin'::app_role)<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS ui | authenticated: has_role(auth.uid(), 'admin'::app_role)<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS ui | authenticated: has_role(auth.uid(), 'admin'::app_role)<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS ui |
| `personalization_locations` | enabled | authenticated: true<br>authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') |
| `personalization_simulations` | enabled | public: seller_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role)<br>authenticated: (seller_id = ( SELECT auth.uid() AS uid)) | public: seller_id = auth.uid()<br>authenticated: (seller_id = ( SELECT auth.uid() AS uid)) | public: seller_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role)<br>authenticated: (seller_id = ( SELECT auth.uid() AS uid)) | public: seller_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role)<br>authenticated: (seller_id = ( SELECT auth.uid() AS uid)) |
| `personalization_sizes` | enabled | authenticated: true<br>authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') |
| `personalization_techniques` | enabled | authenticated: true<br>authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') |
| `pontos_atendimento` | enabled | public: true<br>public: EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role IN ('admin', 'dev'))<br>authenticated: public.is_supervisor_or_above((SELECT auth.uid()))<br>public: (EXISTS ( SELECT 1 FROM public.user_roles WHERE ((user_roles.user_id = ( SELECT auth.uid() AS uid)) AND (user_roles.role = ANY (ARRA | public: EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role IN ('admin', 'dev'))<br>public: (true AND (EXISTS ( SELECT 1 FROM public.user_roles WHERE ((user_roles.user_id = ( SELECT auth.uid() AS uid)) AND (user_roles.role = | public: EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role IN ('admin', 'dev'))<br>public: (true AND (EXISTS ( SELECT 1 FROM public.user_roles WHERE ((user_roles.user_id = ( SELECT auth.uid() AS uid)) AND (user_roles.role = | public: EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role IN ('admin', 'dev'))<br>public: (true AND (EXISTS ( SELECT 1 FROM public.user_roles WHERE ((user_roles.user_id = ( SELECT auth.uid() AS uid)) AND (user_roles.role = |
| `portfolio_items` | enabled | public: is_active = true<br>authenticated: EXISTS ( SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('admin', 'superuser') )<br>public: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (EXISTS ( SELECT 1 FROM public.profiles WHERE ((profiles.id = | authenticated: EXISTS ( SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('admin', 'superuser') )<br>public: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (EXISTS ( SELECT 1 FROM public.profiles WHERE ((profiles.id =  | authenticated: EXISTS ( SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('admin', 'superuser') )<br>public: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (EXISTS ( SELECT 1 FROM public.profiles WHERE ((profiles.id =  | authenticated: EXISTS ( SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('admin', 'superuser') )<br>public: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (EXISTS ( SELECT 1 FROM public.profiles WHERE ((profiles.id =  |
| `postos_atendimento` | enabled | authenticated: is_admin(auth.uid())<br>authenticated: is_active = true OR is_admin(auth.uid())<br>public: EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'supervisor'))<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS u | authenticated: is_admin(auth.uid())<br>public: EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'supervisor'))<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS u | authenticated: is_admin(auth.uid())<br>public: EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'supervisor'))<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS u | authenticated: is_admin(auth.uid())<br>public: EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'supervisor'))<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS u |
| `pre_login_ip_checks` | enabled | PUBLIC: false | PUBLIC: false | PUBLIC: false | PUBLIC: false |
| `price_history` | enabled | authenticated: true | — | — | — |
| `private.quote_price_attestations` | enabled | — | — | — | — |
| `product_categories` | enabled | public: is_active = true<br>public: is_supervisor_or_above(auth.uid())<br>public: deleted_at IS NULL AND is_active = true<br>public: auth.uid() IN (SELECT user_id FROM profiles WHERE role = 'admin')<br>anon: ((deleted_at IS NULL) AND (is_active IS TRUE))<br>authenticated, service_role: ((true AND (( SELECT auth.uid() AS uid) IN ( SELECT profiles.user_id FROM public.profiles WHERE (profiles.role  | public: is_supervisor_or_above(auth.uid())<br>public: auth.uid() IN (SELECT user_id FROM profiles WHERE role = 'admin')<br>authenticated, service_role: ((true AND (( SELECT auth.uid() AS uid) IN ( SELECT profiles.user_id FROM public.profiles WHERE (profiles.role  | public: is_supervisor_or_above(auth.uid())<br>public: auth.uid() IN (SELECT user_id FROM profiles WHERE role = 'admin')<br>authenticated, service_role: ((true AND (( SELECT auth.uid() AS uid) IN ( SELECT profiles.user_id FROM public.profiles WHERE (profiles.role  | public: is_supervisor_or_above(auth.uid())<br>public: auth.uid() IN (SELECT user_id FROM profiles WHERE role = 'admin')<br>authenticated, service_role: ((true AND (( SELECT auth.uid() AS uid) IN ( SELECT profiles.user_id FROM public.profiles WHERE (profiles.role  |
| `product_component_location_techniques` | enabled | authenticated: true<br>authenticated: public.has_role(auth.uid(), 'admin')<br>authenticated: true<br>authenticated: public.has_role(auth.uid(), 'admin'::public.app_role)<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.has_role(( SELECT auth.uid() AS u | authenticated: public.has_role(auth.uid(), 'admin')<br>authenticated: public.has_role(auth.uid(), 'admin'::public.app_role)<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.has_role(( SELECT auth.uid() AS ui | authenticated: public.has_role(auth.uid(), 'admin')<br>authenticated: public.has_role(auth.uid(), 'admin'::public.app_role)<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.has_role(( SELECT auth.uid() AS ui | authenticated: public.has_role(auth.uid(), 'admin')<br>authenticated: public.has_role(auth.uid(), 'admin'::public.app_role)<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.has_role(( SELECT auth.uid() AS ui |
| `product_component_locations` | enabled | authenticated: true<br>authenticated: public.has_role(auth.uid(), 'admin')<br>authenticated: true<br>public: public.has_role(auth.uid(), 'admin')<br>authenticated, service_role: ((true AND public.is_admin(( SELECT auth.uid() AS uid))) OR (pg_has_role(CURRENT_USER, 'authenticated'::name, ' | authenticated: public.has_role(auth.uid(), 'admin')<br>public: public.has_role(auth.uid(), 'admin')<br>authenticated, service_role: (true AND public.is_admin(( SELECT auth.uid() AS uid))) | authenticated: public.has_role(auth.uid(), 'admin')<br>public: public.has_role(auth.uid(), 'admin')<br>authenticated, service_role: (true AND public.is_admin(( SELECT auth.uid() AS uid))) | authenticated: public.has_role(auth.uid(), 'admin')<br>public: public.has_role(auth.uid(), 'admin')<br>authenticated, service_role: (true AND public.is_admin(( SELECT auth.uid() AS uid))) |
| `product_components` | enabled | authenticated: true<br>authenticated: public.has_role(auth.uid(), 'admin')<br>authenticated: true<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS u | authenticated: public.has_role(auth.uid(), 'admin')<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS ui | authenticated: public.has_role(auth.uid(), 'admin')<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS ui | authenticated: public.has_role(auth.uid(), 'admin')<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS ui |
| `product_group_components` | enabled | public: true<br>public: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: true<br>authenticated: public.has_role(auth.uid(), 'admin'::public.app_role)<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.has_role(( SELECT auth.uid() AS u | public: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: public.has_role(auth.uid(), 'admin'::public.app_role)<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.has_role(( SELECT auth.uid() AS ui | public: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: public.has_role(auth.uid(), 'admin'::public.app_role)<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.has_role(( SELECT auth.uid() AS ui | public: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: public.has_role(auth.uid(), 'admin'::public.app_role)<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.has_role(( SELECT auth.uid() AS ui |
| `product_group_location_techniques` | enabled | public: true<br>public: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: true<br>authenticated: public.has_role(auth.uid(), 'admin'::public.app_role)<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.has_role(( SELECT auth.uid() AS u | public: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: public.has_role(auth.uid(), 'admin'::public.app_role)<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.has_role(( SELECT auth.uid() AS ui | public: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: public.has_role(auth.uid(), 'admin'::public.app_role)<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.has_role(( SELECT auth.uid() AS ui | public: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: public.has_role(auth.uid(), 'admin'::public.app_role)<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.has_role(( SELECT auth.uid() AS ui |
| `product_group_locations` | enabled | public: true<br>public: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: true<br>authenticated: public.has_role(auth.uid(), 'admin'::public.app_role)<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.has_role(( SELECT auth.uid() AS u | public: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: public.has_role(auth.uid(), 'admin'::public.app_role)<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.has_role(( SELECT auth.uid() AS ui | public: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: public.has_role(auth.uid(), 'admin'::public.app_role)<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.has_role(( SELECT auth.uid() AS ui | public: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: public.has_role(auth.uid(), 'admin'::public.app_role)<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.has_role(( SELECT auth.uid() AS ui |
| `product_group_members` | enabled | public: true<br>public: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: public.has_role(auth.uid(), 'admin')<br>authenticated: true<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS u | public: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: public.has_role(auth.uid(), 'admin')<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS ui | public: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: public.has_role(auth.uid(), 'admin')<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS ui | public: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: public.has_role(auth.uid(), 'admin')<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS ui |
| `product_groups` | enabled | public: true<br>authenticated: public.has_role(auth.uid(), 'admin')<br>authenticated: true<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS u | authenticated: public.has_role(auth.uid(), 'admin')<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS ui | authenticated: public.has_role(auth.uid(), 'admin')<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS ui | authenticated: public.has_role(auth.uid(), 'admin')<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS ui |
| `product_novelties` | enabled | public: true<br>public: has_role(auth.uid(), 'admin')<br>public: true | public: has_role(auth.uid(), 'admin')<br>public: true | public: has_role(auth.uid(), 'admin')<br>public: true | public: has_role(auth.uid(), 'admin')<br>public: true |
| `product_price_freshness_overrides` | enabled | authenticated: true | authenticated: public.is_admin(( SELECT auth.uid() AS uid)) | authenticated: public.is_admin(( SELECT auth.uid() AS uid)) | authenticated: public.is_admin(( SELECT auth.uid() AS uid)) |
| `product_sync_logs` | enabled | authenticated, service_role: public.is_admin(( SELECT auth.uid() AS uid)) | authenticated, service_role: public.is_admin(( SELECT auth.uid() AS uid)) | — | — |
| `product_views` | enabled | authenticated: seller_id = auth.uid()<br>authenticated: public.has_role(auth.uid(), 'admin')<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS u | authenticated: seller_id = auth.uid()<br>public: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (seller_id = ( SELECT auth.uid() AS uid))) | — | — |
| `products` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `profiles` | enabled | public: auth.uid() = user_id<br>authenticated: is_gerente_pa() AND pa_id = current_user_pa_id()<br>authenticated: is_gestor_compras() AND cooperativa_id = current_user_cooperativa_id()<br>authenticated: user_id = auth.uid() OR is_admin(auth.uid())<br>public: public.has_role(auth.uid(), 'admin')<br>authenticated, service_role: ((true AND public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role)) OR (pg_has_role(CURRENT_USER | public: auth.uid() = user_id<br>authenticated: user_id = auth.uid()<br>public: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (user_id = ( SELECT auth.uid() AS uid))) | public: auth.uid() = user_id<br>public: public.has_role(auth.uid(), 'admin')<br>authenticated: user_id = auth.uid()<br>public: EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin', 'supervisor'))<br>authenticated, service_role: (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) OR public.has_role(( SELECT auth.uid()  | — |
| `public_token_failures` | enabled | authenticated: public.is_admin(( SELECT auth.uid() AS uid)) | service_role: true | — | — |
| `push_subscriptions` | enabled | public: (( SELECT auth.uid() AS uid) = user_id) | public: (( SELECT auth.uid() AS uid) = user_id) | public: (( SELECT auth.uid() AS uid) = user_id) | public: (( SELECT auth.uid() AS uid) = user_id) |
| `qa_block_monitor_runs` | enabled | authenticated: public.can_view_telemetry(( SELECT auth.uid() AS uid)) | — | — | — |
| `qa_release_evidences` | enabled | public: EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'diretoria'))<br>authenticated: has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'dev'::app_role)<br>authenticated, service_role: ((true AND (EXISTS ( SELECT 1 FROM public.profiles WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND (prof | public: EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'diretoria'))<br>authenticated: has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'dev'::app_role)<br>authenticated, service_role: ((true AND (EXISTS ( SELECT 1 FROM public.profiles WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND (prof | public: EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'diretoria'))<br>public: (true AND (EXISTS ( SELECT 1 FROM public.profiles WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND (profiles.role = ANY (ARRAY | public: EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'diretoria'))<br>public: (true AND (EXISTS ( SELECT 1 FROM public.profiles WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND (profiles.role = ANY (ARRAY |
| `qa_releases` | enabled | public: EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'diretoria'))<br>authenticated: has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'dev'::app_role)<br>authenticated, service_role: ((true AND (EXISTS ( SELECT 1 FROM public.profiles WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND (prof | public: EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'diretoria'))<br>authenticated: has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'dev'::app_role)<br>authenticated, service_role: ((true AND (EXISTS ( SELECT 1 FROM public.profiles WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND (prof | public: EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'diretoria'))<br>public: (true AND (EXISTS ( SELECT 1 FROM public.profiles WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND (profiles.role = ANY (ARRAY | public: EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'diretoria'))<br>public: (true AND (EXISTS ( SELECT 1 FROM public.profiles WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND (profiles.role = ANY (ARRAY |
| `qa_rls_audits` | enabled | authenticated: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | authenticated: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | authenticated: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | authenticated: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) |
| `qa_run_steps` | enabled | public: EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'diretoria'))<br>authenticated: has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'dev'::app_role)<br>authenticated, service_role: ((true AND (EXISTS ( SELECT 1 FROM public.profiles WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND (prof | public: EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'diretoria'))<br>authenticated: has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'dev'::app_role)<br>authenticated, service_role: ((true AND (EXISTS ( SELECT 1 FROM public.profiles WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND (prof | public: EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'diretoria'))<br>authenticated: has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'dev'::app_role)<br>authenticated, service_role: ((true AND (EXISTS ( SELECT 1 FROM public.profiles WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND (prof | public: EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'diretoria'))<br>authenticated: has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'dev'::app_role)<br>authenticated, service_role: ((true AND (EXISTS ( SELECT 1 FROM public.profiles WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND (prof |
| `qa_runs` | enabled | authenticated: (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) OR public.has_role(( SELECT auth.uid() AS uid), 'dev' | authenticated: (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) OR public.has_role(( SELECT auth.uid() AS uid), 'dev' | — | — |
| `query_telemetry` | enabled | authenticated: public.is_dev(( SELECT auth.uid() AS uid)) | authenticated: (user_id = ( SELECT auth.uid() AS uid)) | — | authenticated: public.is_dev(( SELECT auth.uid() AS uid)) |
| `quote_approval_evidence_keys` | enabled | public: false | public: false | public: false | public: false |
| `quote_approval_tokens` | enabled | public: EXISTS ( SELECT 1 FROM quotes q WHERE q.id = quote_approval_tokens.quote_id AND (q.seller_id = auth.uid() OR has_role(auth.uid(), 'a<br>public: true<br>authenticated: (public.can_view_all_sales() OR (seller_id = ( SELECT auth.uid() AS uid))) | public: EXISTS ( SELECT 1 FROM quotes q WHERE q.id = quote_approval_tokens.quote_id AND (q.seller_id = auth.uid() OR has_role(auth.uid(), 'a<br>public: true<br>authenticated: (public.can_view_all_sales() OR (seller_id = ( SELECT auth.uid() AS uid))) | public: true<br>authenticated: (public.can_view_all_sales() OR (seller_id = ( SELECT auth.uid() AS uid))) | public: true<br>authenticated: (public.can_view_all_sales() OR (seller_id = ( SELECT auth.uid() AS uid))) |
| `quote_audit_logs` | enabled | authenticated: public.has_role(auth.uid(), 'admin')<br>authenticated: EXISTS ( SELECT 1 FROM public.quotes WHERE id = quote_audit_logs.quote_id AND seller_id = auth.uid() )<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.has_role(( SELECT auth.uid() AS u | — | — | — |
| `quote_comments` | enabled | public: EXISTS ( SELECT 1 FROM quotes WHERE quotes.id = quote_comments.quote_id AND (quotes.sales_rep_id = auth.uid() OR quotes.created_by =<br>authenticated: is_manager_or_admin()<br>authenticated: EXISTS ( SELECT 1 FROM public.quotes q WHERE q.id::text = quote_comments.quote_id AND q.seller_id = auth.uid() )<br>authenticated: user_id = auth.uid() OR public.is_admin(auth.uid())<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_manager_or_admin()) OR (pg_has | public: auth.uid() = user_id<br>authenticated: user_id = auth.uid() AND ( public.can_view_all_sales() OR EXISTS ( SELECT 1 FROM public.quotes q WHERE q.id::text = quote_com<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND ((user_id = ( SELECT auth.uid() AS uid))  | authenticated: user_id = auth.uid()<br>public: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (user_id = ( SELECT auth.uid() AS uid))) | authenticated: user_id = auth.uid() OR public.can_manage_quotes(auth.uid())<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND ((user_id = ( SELECT auth.uid() AS uid))  |
| `quote_consolidations` | enabled | public: (EXISTS ( SELECT 1 FROM public.profiles p WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) AND (p.role = ANY (ARRAY['gestor_compras' | public: (EXISTS ( SELECT 1 FROM public.profiles p WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) AND (p.role = ANY (ARRAY['gestor_compras' | public: (EXISTS ( SELECT 1 FROM public.profiles p WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) AND (p.role = ANY (ARRAY['gestor_compras' | public: (EXISTS ( SELECT 1 FROM public.profiles p WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) AND (p.role = ANY (ARRAY['gestor_compras' |
| `quote_history` | enabled | public: EXISTS ( SELECT 1 FROM quotes q WHERE q.id = quote_history.quote_id AND (q.seller_id = auth.uid() OR has_role(auth.uid(), 'admin'::a<br>authenticated: (EXISTS ( SELECT 1 FROM public.quotes q WHERE ((q.id = quote_history.quote_id) AND ((q.seller_id = ( SELECT auth.uid() AS uid | public: EXISTS ( SELECT 1 FROM quotes q WHERE q.id = quote_history.quote_id AND (q.seller_id = auth.uid() OR has_role(auth.uid(), 'admin'::a | — | — |
| `quote_item_personalizations` | enabled | authenticated: EXISTS ( SELECT 1 FROM public.quote_items qi JOIN public.quotes q ON q.id = qi.quote_id WHERE qi.id = quote_item_id AND (q.se<br>authenticated: EXISTS ( SELECT 1 FROM public.quote_items qi JOIN public.quotes q ON q.id = qi.quote_id WHERE qi.id = quote_item_id AND (q.se<br>authenticated, service_role: (public.can_view_all_sales() OR (EXISTS ( SELECT 1 FROM (public.quote_items qi JOIN public.quotes q ON ((q.id = | authenticated: EXISTS ( SELECT 1 FROM public.quote_items qi JOIN public.quotes q ON q.id = qi.quote_id WHERE qi.id = quote_item_id AND (q.se<br>authenticated, service_role: (public.can_view_all_sales() OR (EXISTS ( SELECT 1 FROM (public.quote_items qi JOIN public.quotes q ON ((q.id = | authenticated: EXISTS ( SELECT 1 FROM public.quote_items qi JOIN public.quotes q ON q.id = qi.quote_id WHERE qi.id = quote_item_id AND (q.se<br>authenticated, service_role: (public.can_view_all_sales() OR (EXISTS ( SELECT 1 FROM (public.quote_items qi JOIN public.quotes q ON ((q.id = | authenticated: EXISTS ( SELECT 1 FROM public.quote_items qi JOIN public.quotes q ON q.id = qi.quote_id WHERE qi.id = quote_item_id AND (q.se<br>authenticated, service_role: (public.can_view_all_sales() OR (EXISTS ( SELECT 1 FROM (public.quote_items qi JOIN public.quotes q ON ((q.id = |
| `quote_items` | enabled | authenticated: EXISTS ( SELECT 1 FROM public.quotes q WHERE q.id = quote_id AND (q.seller_id = auth.uid() OR public.has_role(auth.uid(), 'ad<br>authenticated: EXISTS ( SELECT 1 FROM public.quotes q WHERE q.id = quote_id AND (q.seller_id = auth.uid() OR public.has_role(auth.uid(), 'ad<br>authenticated, service_role: (public.can_view_all_sales() OR (EXISTS ( SELECT 1 FROM public.quotes q WHERE ((q.id = quote_items.quote_id) AN | authenticated: EXISTS ( SELECT 1 FROM public.quotes q WHERE q.id = quote_id AND (q.seller_id = auth.uid() OR public.has_role(auth.uid(), 'ad<br>authenticated, service_role: (public.can_view_all_sales() OR (EXISTS ( SELECT 1 FROM public.quotes q WHERE ((q.id = quote_items.quote_id) AN | authenticated: EXISTS ( SELECT 1 FROM public.quotes q WHERE q.id = quote_id AND (q.seller_id = auth.uid() OR public.has_role(auth.uid(), 'ad<br>authenticated, service_role: (public.can_view_all_sales() OR (EXISTS ( SELECT 1 FROM public.quotes q WHERE ((q.id = quote_items.quote_id) AN | authenticated: EXISTS ( SELECT 1 FROM public.quotes q WHERE q.id = quote_id AND (q.seller_id = auth.uid() OR public.has_role(auth.uid(), 'ad<br>authenticated, service_role: (public.can_view_all_sales() OR (EXISTS ( SELECT 1 FROM public.quotes q WHERE ((q.id = quote_items.quote_id) AN |
| `quote_number_counters` | enabled | public: false | public: false | public: false | public: false |
| `quote_save_idempotency` | enabled | authenticated: (( SELECT auth.uid() AS uid) = actor_id) | authenticated: ((( SELECT auth.uid() AS uid) = actor_id) AND (EXISTS ( SELECT 1 FROM public.quotes q WHERE ((q.id = quote_save_idempotency.q | — | — |
| `quote_templates` | enabled | authenticated: public.can_view_all_sales() OR seller_id = auth.uid()<br>authenticated: is_public OR created_by = auth.uid() OR seller_id = auth.uid()<br>authenticated: created_by = auth.uid() OR seller_id = auth.uid()<br>authenticated: public.has_role(auth.uid(), 'admin')<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.has_role(( SELECT auth.uid() AS u | authenticated: public.can_view_all_sales() OR seller_id = auth.uid()<br>authenticated: created_by = auth.uid() OR seller_id = auth.uid()<br>authenticated: public.has_role(auth.uid(), 'admin')<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.has_role(( SELECT auth.uid() AS u | authenticated: public.can_view_all_sales() OR seller_id = auth.uid()<br>authenticated: created_by = auth.uid() OR seller_id = auth.uid()<br>authenticated: public.has_role(auth.uid(), 'admin')<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.has_role(( SELECT auth.uid() AS u | authenticated: public.can_view_all_sales() OR seller_id = auth.uid()<br>authenticated: created_by = auth.uid() OR seller_id = auth.uid()<br>authenticated: public.has_role(auth.uid(), 'admin')<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.has_role(( SELECT auth.uid() AS u |
| `quotes` | enabled | authenticated: seller_id = auth.uid() OR public.has_role(auth.uid(), 'admin')<br>authenticated: (deleted_at IS NULL) AND (can_view_all_sales() OR (has_role(auth.uid(), 'supervisor'::app_role) AND ((organization_id IS NULL<br>authenticated: (deleted_at IS NULL) AND ((has_role(auth.uid(), 'gerente_pa'::app_role) AND (pa_id = get_user_pa_id())) OR (has_role(auth.uid<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND ((deleted_at IS NULL) AND ((public.has_r | authenticated: seller_id = auth.uid()<br>authenticated: public.can_view_all_sales() OR seller_id = auth.uid()<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (public.can_view_all_sales() OR (seller_i | authenticated: seller_id = auth.uid() OR public.has_role(auth.uid(), 'admin')<br>authenticated: public.can_view_all_sales() OR (public.has_role(auth.uid(),'supervisor'::public.app_role) AND (organization_id IS NULL OR org<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (public.can_view_all_sales() OR (public.h | public: (seller_id = auth.uid()) OR has_role(auth.uid(), 'admin'::app_role)<br>authenticated: public.can_view_all_sales() OR seller_id = auth.uid()<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (public.can_view_all_sales() OR (seller_i |
| `rate_limits` | enabled | public: true | — | — | — |
| `redis_config` | enabled | public: true | — | — | — |
| `request_rate_limits` | enabled | authenticated: public.is_dev(( SELECT auth.uid() AS uid))<br>service_role: true | service_role: true | service_role: true | service_role: true |
| `rls_denial_log` | enabled | authenticated: public.is_supervisor_or_above(( SELECT auth.uid() AS uid)) | authenticated: false | authenticated: false | authenticated: public.is_admin_strict(( SELECT auth.uid() AS uid)) |
| `role_migration_batches` | enabled | authenticated: public.is_supervisor_or_above(( SELECT auth.uid() AS uid)) | authenticated: false | authenticated: false | authenticated: false |
| `role_migration_items` | enabled | authenticated: public.is_supervisor_or_above(( SELECT auth.uid() AS uid)) | authenticated: false | authenticated: false | authenticated: false |
| `role_permissions` | enabled | authenticated: has_role(auth.uid(), 'admin')<br>authenticated: true<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS u | authenticated: has_role(auth.uid(), 'admin')<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS ui | authenticated: has_role(auth.uid(), 'admin')<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS ui | authenticated: has_role(auth.uid(), 'admin')<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS ui |
| `roles` | enabled | public: auth.role() = 'authenticated'<br>public: public.has_role(auth.uid(), 'admin'::app_role) | public: public.has_role(auth.uid(), 'admin'::app_role) | public: public.has_role(auth.uid(), 'admin'::app_role) | public: public.has_role(auth.uid(), 'admin'::app_role) |
| `sales_goals` | enabled | authenticated, service_role: ((user_id = ( SELECT auth.uid() AS uid)) OR public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_ro | public: (user_id = ( SELECT auth.uid() AS uid)) | authenticated, service_role: ((user_id = ( SELECT auth.uid() AS uid)) OR public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_ro | authenticated, service_role: ((user_id = ( SELECT auth.uid() AS uid)) OR public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_ro |
| `saved_filters` | enabled | authenticated: (user_id = ( SELECT auth.uid() AS uid)) | authenticated: (user_id = ( SELECT auth.uid() AS uid)) | authenticated: (user_id = ( SELECT auth.uid() AS uid)) | authenticated: (user_id = ( SELECT auth.uid() AS uid)) |
| `saved_trends_views` | enabled | authenticated: (user_id = ( SELECT auth.uid() AS uid)) | authenticated: (user_id = ( SELECT auth.uid() AS uid)) | authenticated: (user_id = ( SELECT auth.uid() AS uid)) | authenticated: (user_id = ( SELECT auth.uid() AS uid)) |
| `scheduled_exports` | enabled | public: (( SELECT auth.uid() AS uid) = user_id) | public: (( SELECT auth.uid() AS uid) = user_id) | public: (( SELECT auth.uid() AS uid) = user_id) | public: (( SELECT auth.uid() AS uid) = user_id) |
| `scheduled_notifications` | enabled | public: (( SELECT auth.uid() AS uid) = user_id) | — | — | — |
| `scheduled_reports` | enabled | authenticated: (( SELECT auth.uid() AS uid) = user_id) | authenticated: (( SELECT auth.uid() AS uid) = user_id) | authenticated: (( SELECT auth.uid() AS uid) = user_id) | authenticated: (( SELECT auth.uid() AS uid) = user_id) |
| `search_analytics` | enabled | authenticated: ((( SELECT auth.uid() AS uid) IS NOT NULL) AND ((( SELECT auth.uid() AS uid) = user_id) OR ( SELECT public.is_manager_or_admi | authenticated: ((( SELECT auth.uid() AS uid) IS NOT NULL) AND (( SELECT auth.uid() AS uid) = user_id)) | — | — |
| `secret_rotation_log` | enabled | authenticated: public.is_dev(( SELECT auth.uid() AS uid)) | authenticated, service_role: (public.is_admin(( SELECT auth.uid() AS uid)) AND (rotated_by = ( SELECT auth.uid() AS uid))) | — | — |
| `security_settings` | enabled | public: true<br>public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) |
| `seller_achievements` | enabled | public: auth.uid() = user_id OR has_role(auth.uid(), 'admin') | public: auth.uid() = user_id | — | — |
| `seller_bitrix_map` | enabled | authenticated: public.can_manage_connections(( SELECT auth.uid() AS uid)) | authenticated: (public.can_manage_connections(( SELECT auth.uid() AS uid)) AND (NOT (updated_by IS DISTINCT FROM ( SELECT auth.uid() AS uid) | authenticated: public.can_manage_connections(( SELECT auth.uid() AS uid)) | authenticated: public.can_manage_connections(( SELECT auth.uid() AS uid)) |
| `seller_cart_items` | enabled | public: cart_id IN (SELECT id FROM public.seller_carts WHERE seller_id = auth.uid())<br>authenticated: (EXISTS ( SELECT 1 FROM public.seller_carts c WHERE ((c.id = seller_cart_items.cart_id) AND (c.seller_id = ( SELECT auth.uid( | public: cart_id IN (SELECT id FROM public.seller_carts WHERE seller_id = auth.uid())<br>authenticated: (EXISTS ( SELECT 1 FROM public.seller_carts c WHERE ((c.id = seller_cart_items.cart_id) AND (c.seller_id = ( SELECT auth.uid( | public: cart_id IN (SELECT id FROM public.seller_carts WHERE seller_id = auth.uid())<br>authenticated: (EXISTS ( SELECT 1 FROM public.seller_carts c WHERE ((c.id = seller_cart_items.cart_id) AND (c.seller_id = ( SELECT auth.uid( | public: cart_id IN (SELECT id FROM public.seller_carts WHERE seller_id = auth.uid())<br>authenticated: (EXISTS ( SELECT 1 FROM public.seller_carts c WHERE ((c.id = seller_cart_items.cart_id) AND (c.seller_id = ( SELECT auth.uid( |
| `seller_carts` | enabled | public: auth.uid() = seller_id<br>authenticated: (seller_id = ( SELECT auth.uid() AS uid)) | public: auth.uid() = seller_id<br>authenticated: (seller_id = ( SELECT auth.uid() AS uid)) | public: auth.uid() = seller_id<br>authenticated: (seller_id = ( SELECT auth.uid() AS uid)) | public: auth.uid() = seller_id<br>authenticated: (seller_id = ( SELECT auth.uid() AS uid)) |
| `seller_discount_limits` | enabled | authenticated: user_id = auth.uid()<br>authenticated: public.can_approve_discount(auth.uid())<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (user_id = ( SELECT auth.uid() AS uid))) | authenticated: public.can_approve_discount(auth.uid())<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.can_approve_discount(( SELECT auth | authenticated: public.can_approve_discount(auth.uid())<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.can_approve_discount(( SELECT auth | authenticated: public.can_approve_discount(auth.uid())<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.can_approve_discount(( SELECT auth |
| `seller_gamification` | enabled | public: auth.uid() = user_id OR has_role(auth.uid(), 'admin') | public: auth.uid() = user_id | public: auth.uid() = user_id | — |
| `sensitive_access_logs` | enabled | authenticated: public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) | — | — | — |
| `sicoob_approval_delegations` | enabled | authenticated: ((delegator_id = ( SELECT auth.uid() AS uid)) OR (delegate_id = ( SELECT auth.uid() AS uid)) OR (EXISTS ( SELECT 1 FROM publi | — | — | — |
| `sicoob_approval_deliveries` | enabled | public: false | public: false | public: false | public: false |
| `sicoob_approval_delivery_archive` | enabled | public: false | public: false | public: false | public: false |
| `sicoob_approval_policies` | enabled | authenticated: (EXISTS ( SELECT 1 FROM (public.user_roles ur JOIN public.profiles p ON (((p.user_id = ur.user_id) OR (p.id = ur.user_id))))  | authenticated: (EXISTS ( SELECT 1 FROM (public.user_roles ur JOIN public.profiles p ON (((p.user_id = ur.user_id) OR (p.id = ur.user_id))))  | authenticated: (EXISTS ( SELECT 1 FROM (public.user_roles ur JOIN public.profiles p ON (((p.user_id = ur.user_id) OR (p.id = ur.user_id))))  | authenticated: (EXISTS ( SELECT 1 FROM (public.user_roles ur JOIN public.profiles p ON (((p.user_id = ur.user_id) OR (p.id = ur.user_id))))  |
| `sicoob_approval_requests` | enabled | public: auth.uid() = requester_id<br>public: EXISTS ( SELECT 1 FROM profiles WHERE id = auth.uid() AND (role IN ('supervisor', 'dev', 'gestor_compras') OR (role = 'gerente_pa' A<br>authenticated: ((requester_id = ( SELECT auth.uid() AS uid)) OR (approver_id = ( SELECT auth.uid() AS uid)) OR public.sicoob_current_actor_c | public: (( SELECT auth.uid() AS uid) = requester_id) | authenticated: ((requester_id = ( SELECT auth.uid() AS uid)) OR public.sicoob_current_actor_can_approve_order(order_id, false)) | — |
| `sicoob_approval_worker_dispatches` | enabled | public: false | public: false | public: false | public: false |
| `sicoob_brand_competences` | enabled | authenticated: user_id = (SELECT auth.uid()) OR EXISTS ( SELECT 1 FROM public.user_roles ur WHERE ur.user_id = (SELECT auth.uid()) AND ur.ro | — | — | — |
| `sicoob_budget_audit` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `sicoob_campaigns` | enabled | authenticated: public.user_can_access_cooperativa(cooperativa_id)<br>authenticated: (public.is_admin(( SELECT auth.uid() AS uid)) OR ((public.is_gestor_compras() OR public.user_is_comprador_singular()) AND pub | authenticated: (public.is_admin(( SELECT auth.uid() AS uid)) OR ((public.is_gestor_compras() OR public.user_is_comprador_singular()) AND pub | authenticated: (public.is_admin(( SELECT auth.uid() AS uid)) OR ((public.is_gestor_compras() OR public.user_is_comprador_singular()) AND pub | authenticated: (public.is_admin(( SELECT auth.uid() AS uid)) OR ((public.is_gestor_compras() OR public.user_is_comprador_singular()) AND pub |
| `sicoob_centrais` | enabled | public: (( SELECT auth.role() AS role) = 'authenticated'::text) | authenticated: (public.is_admin(( SELECT auth.uid() AS uid)) AND ((( SELECT auth.jwt() AS jwt) ->> 'aal'::text) = 'aal2'::text)) | authenticated: (public.is_admin(( SELECT auth.uid() AS uid)) AND ((( SELECT auth.jwt() AS jwt) ->> 'aal'::text) = 'aal2'::text)) | authenticated: (public.is_admin(( SELECT auth.uid() AS uid)) AND ((( SELECT auth.jwt() AS jwt) ->> 'aal'::text) = 'aal2'::text)) |
| `sicoob_delivery_allocations` | enabled | authenticated: (public.sicoob_current_actor_can_receive_destination(destination_id) OR (EXISTS ( SELECT 1 FROM public.sicoob_delivery_destin | — | — | — |
| `sicoob_delivery_destinations` | enabled | authenticated: (public.sicoob_current_actor_can_view_all_consolidation(consolidation_id) OR public.sicoob_current_actor_can_receive_destinat | — | — | — |
| `sicoob_delivery_receipt_events` | enabled | authenticated: (EXISTS ( SELECT 1 FROM (public.sicoob_delivery_allocations a JOIN public.sicoob_delivery_destinations d ON ((d.id = a.destin | — | — | — |
| `sicoob_document_registry` | enabled | authenticated: public.sicoob_current_actor_can_manage_fulfillment(order_id) | — | — | — |
| `sicoob_invitation_events` | enabled | authenticated: ((actor_id = ( SELECT auth.uid() AS uid)) OR (target_user_id = ( SELECT auth.uid() AS uid)) OR public.is_admin(( SELECT auth. | — | — | — |
| `sicoob_invitations` | enabled | authenticated: ((invited_by = ( SELECT auth.uid() AS uid)) OR (accepted_by = ( SELECT auth.uid() AS uid)) OR public.is_admin(( SELECT auth.u | — | — | — |
| `sicoob_kit_quote_requests` | enabled | authenticated: (actor_id = ( SELECT auth.uid() AS uid)) | — | — | — |
| `sicoob_manager_audit` | enabled | public: auth.uid() = manager_id<br>public: public.has_role(auth.uid(), 'admin')<br>authenticated, service_role: ((true AND public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role)) OR (true AND (( SELECT auth. | — | — | — |
| `sicoob_order_artwork_versions` | enabled | authenticated: public.sicoob_current_actor_can_read_order(order_id) | — | — | — |
| `sicoob_order_comments` | enabled | anon: false<br>authenticated: (EXISTS ( SELECT 1 FROM public.sicoob_orders o WHERE (o.id = sicoob_order_comments.order_id))) | anon: false<br>authenticated: (author_id = ( SELECT auth.uid() AS uid)) | anon: false<br>authenticated: (author_id = ( SELECT auth.uid() AS uid)) | authenticated: ((author_id = ( SELECT auth.uid() AS uid)) OR public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) OR publi<br>anon: false |
| `sicoob_order_history` | enabled | authenticated: has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'dev'::app_role) OR EXISTS (SELECT 1 FROM public.sicoob_orders <br>authenticated: public.sicoob_current_actor_can_read_order(order_id) | public: (( SELECT auth.uid() AS uid) = user_id) | — | — |
| `sicoob_order_incident_events` | enabled | authenticated: (EXISTS ( SELECT 1 FROM public.sicoob_order_incidents i WHERE ((i.id = sicoob_order_incident_events.incident_id) AND public.s | — | — | — |
| `sicoob_order_incidents` | enabled | authenticated: public.sicoob_current_actor_can_read_order(order_id) | — | — | — |
| `sicoob_order_invoices` | enabled | authenticated: public.sicoob_current_actor_can_read_order(order_id) | — | — | — |
| `sicoob_order_item_destinations` | enabled | authenticated: (EXISTS ( SELECT 1 FROM (public.sicoob_order_items oi JOIN public.sicoob_orders o ON ((o.id = oi.order_id))) WHERE (oi.id = s | — | — | — |
| `sicoob_order_item_logs` | enabled | authenticated: has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'dev'::app_role) OR EXISTS (SELECT 1 FROM public.sicoob_orders <br>authenticated: public.sicoob_current_actor_can_read_order(order_id) | — | — | — |
| `sicoob_order_items` | enabled | public: EXISTS ( SELECT 1 FROM public.sicoob_orders o WHERE o.id = sicoob_order_items.order_id AND ( o.pa_id = public.current_user_pa_id() O<br>authenticated: public.sicoob_current_actor_can_read_order(order_id) | — | — | — |
| `sicoob_order_payments` | enabled | authenticated: public.sicoob_current_actor_can_read_order(order_id) | — | — | — |
| `sicoob_order_settlement_audit` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `sicoob_order_shipments` | enabled | authenticated: public.sicoob_current_actor_can_read_order(order_id) | — | — | — |
| `sicoob_orders` | enabled | authenticated: is_admin(auth.uid())<br>public: (has_role(auth.uid(), 'gerente_pa') AND pa_id = get_user_pa_id()) OR (has_role(auth.uid(), 'comprador_pac') AND pa_id = get_user_pa_<br>authenticated: public.sicoob_current_actor_can_read_order(id)<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS u | authenticated: is_admin(auth.uid())<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS ui | authenticated: is_admin(auth.uid())<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS ui | authenticated: is_admin(auth.uid())<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_admin(( SELECT auth.uid() AS ui |
| `sicoob_performance_reports` | enabled | authenticated, service_role: (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) OR public.has_role(( SELECT auth.uid()  | — | — | — |
| `sicoob_quote_reorder_requests` | enabled | authenticated: (actor_id = ( SELECT auth.uid() AS uid)) | — | — | — |
| `sicoob_reorder_requests` | enabled | authenticated: (actor_id = ( SELECT auth.uid() AS uid)) | — | — | — |
| `sicoob_rls_audit_logs` | enabled | public: public.has_role(auth.uid(), 'admin')<br>public: EXISTS ( SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'diretoria') )<br>authenticated: ( SELECT public.can_view_audit_logs(( SELECT auth.uid() AS uid)) AS can_view_audit_logs) | — | — | — |
| `sicoob_temas` | enabled | public: true | — | — | — |
| `simulator_wizard_drafts` | enabled | public: auth.uid() = user_id<br>authenticated: (user_id = ( SELECT auth.uid() AS uid)) | public: auth.uid() = user_id<br>authenticated: (user_id = ( SELECT auth.uid() AS uid)) | public: auth.uid() = user_id<br>authenticated: (user_id = ( SELECT auth.uid() AS uid)) | public: auth.uid() = user_id<br>authenticated: (user_id = ( SELECT auth.uid() AS uid)) |
| `sincronizacoes_execucoes` | enabled | authenticated: true | — | — | — |
| `singulares` | enabled | authenticated: (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) OR public.has_role(( SELECT auth.uid() AS uid), 'dev' | authenticated: (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) OR public.has_role(( SELECT auth.uid() AS uid), 'dev' | authenticated: (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) OR public.has_role(( SELECT auth.uid() AS uid), 'dev' | authenticated: (public.has_role(( SELECT auth.uid() AS uid), 'admin'::public.app_role) OR public.has_role(( SELECT auth.uid() AS uid), 'dev' |
| `step_up_audit_log` | enabled | public: public.is_dev(auth.uid())<br>public: auth.uid() = user_id<br>authenticated, service_role: ((true AND public.is_dev(( SELECT auth.uid() AS uid))) OR (true AND (( SELECT auth.uid() AS uid) = user_id))) | — | — | — |
| `step_up_challenges` | enabled | public: (( SELECT auth.uid() AS uid) = user_id) | — | — | — |
| `step_up_tokens` | enabled | public: (( SELECT auth.uid() AS uid) = user_id) | — | — | — |
| `store_rewards` | enabled | public: auth.uid() IS NOT NULL AND is_active = true | — | — | — |
| `suppliers` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `sync_jobs` | enabled | public: auth.uid() = created_by | — | — | — |
| `system_settings` | enabled | authenticated: true<br>public: auth.role() = 'authenticated'<br>public: EXISTS ( SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND (profiles.role = 'admin' OR profiles.role = 'dev') )<br>authenticated: public.is_supervisor_or_above(auth.uid())<br>authenticated: public.is_supervisor_or_above(auth.uid())<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_supervisor_or_above(( SELECT a<br>authenticated: (key = 'freight_table'::text) | public: EXISTS ( SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND (profiles.role = 'admin' OR profiles.role = 'dev') )<br>authenticated: public.is_supervisor_or_above(auth.uid())<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_supervisor_or_above(( SELECT au | public: EXISTS ( SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND (profiles.role = 'admin' OR profiles.role = 'dev') )<br>authenticated: public.is_supervisor_or_above(auth.uid())<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_supervisor_or_above(( SELECT au | public: EXISTS ( SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND (profiles.role = 'admin' OR profiles.role = 'dev') )<br>authenticated: public.is_supervisor_or_above(auth.uid())<br>authenticated, service_role: (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_supervisor_or_above(( SELECT au |
| `t_ids` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `telemetry_events` | enabled | public: EXISTS ( SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role IN ('dev', 'supervisor', 'gestor_compras') )<br>authenticated: public.is_supervisor_or_above(auth.uid())<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND public.is_supervisor_or_above(( SELECT a | public: true<br>authenticated: true<br>public: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND true) OR (true AND true)) | — | — |
| `telemetry_logs` | enabled | authenticated: has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'dev'::app_role)<br>authenticated: auth.uid() = user_id<br>authenticated, service_role: ((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (public.has_role(( SELECT auth.uid() AS  | public: true<br>authenticated: auth.uid() = user_id<br>public: ((true AND true) OR (pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text) AND (( SELECT auth.uid() AS uid) = user_id))) | — | — |
| `telemetry_query_performance` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `template_versions` | enabled | public: true | — | — | — |
| `test_suites_runs` | enabled | authenticated: public.can_view_telemetry() | — | — | — |
| `two_factor_secrets` | enabled | public: true | — | — | — |
| `user_2fa_settings` | enabled | public: auth.uid() = user_id<br>public: auth.uid() = user_id | public: auth.uid() = user_id | public: auth.uid() = user_id | public: auth.uid() = user_id |
| `user_allowed_ips` | enabled | public: auth.uid() = user_id OR has_role(auth.uid(), 'admin'::app_role)<br>public: auth.uid() = user_id OR has_role(auth.uid(), 'admin'::app_role) | public: auth.uid() = user_id OR has_role(auth.uid(), 'admin'::app_role) | public: auth.uid() = user_id OR has_role(auth.uid(), 'admin'::app_role) | public: auth.uid() = user_id OR has_role(auth.uid(), 'admin'::app_role) |
| `user_comparisons` | enabled | public: auth.uid() = user_id<br>public: is_public = true AND share_token IS NOT NULL AND (share_expires_at IS NULL OR share_expires_at > now())<br>public: ((true AND ((is_public = true) AND (share_token IS NOT NULL) AND ((share_expires_at IS NULL) OR (share_expires_at > now())))) OR (tr | public: auth.uid() = user_id<br>public: (true AND (( SELECT auth.uid() AS uid) = user_id)) | public: auth.uid() = user_id<br>public: (true AND (( SELECT auth.uid() AS uid) = user_id)) | public: auth.uid() = user_id<br>public: (true AND (( SELECT auth.uid() AS uid) = user_id)) |
| … +19 linhas — lista completa em `context.json` | | | | | |

> `—` com RLS ligado = ninguém além de service_role. `sem RLS` = qualquer chave anon lê/escreve tudo.

## Onde o RLS é IGNORADO (service_role) — 419 arquivo(s)

- `docs/execucao/auditoria-planejamento-2026-10-13/reproducao/sicoob_simulacoes_auditoria.py`
- `docs/execucao/auditoria-planejamento-2026-10-13/reproducao/sicoob_simular_rls_20261013.py`
- `docs/execucao/evidencias/sicoob_reconciliacao_restante_20260916.sql`
- `docs/plano-implementacao/plano-copiloto-vendas-sussurro-150-etapas-20261016/motor-nao-executado/edge/copilot-analyze.index.ts`
- `docs/plano-implementacao/plano-copiloto-vendas-sussurro-150-etapas-20261016/motor-nao-executado/edge/copilot-quote-context.index.ts`
- `docs/plano-implementacao/plano-copiloto-vendas-sussurro-150-etapas-20261016/motor-nao-executado/edge/copilot-suggest.index.ts`
- `e2e/helpers/cleanup-client.ts`
- `scripts/ai-context/cenarios.mjs`
- `scripts/ai-context/gerar.unit.mjs`
- `scripts/check-edge-authorization.mjs`
- `scripts/check-security-definer-acl.mjs`
- `scripts/db-performance-audit.mjs`
- `scripts/db/apply-sicoob-migrations.mjs`
- `scripts/db/check-live-api-inventory.mjs`
- `scripts/db/check-runtime-refs.mjs`
- `scripts/deno-test.mjs`
- `scripts/e2e-cleanup.mjs`
- `scripts/e2e-target.mjs`
- `scripts/enterprise-dossier-builder.mjs`
- `scripts/generate-audit-dossier.mjs`
- `scripts/generate-enterprise-report.mjs`
- `scripts/inventario/gerar-banco.mjs`
- `scripts/lib/test-suite-run-recorder.mjs`
- `scripts/load-test.mjs`
- `scripts/qa/simular-acl-efetiva.py`
- `scripts/qa/simular-agendamento-outbox.py`
- `scripts/qa/simular-aprovacao-publica.py`
- `scripts/qa/simular-consolidacao-orcamentos.py`
- `scripts/qa/simular-controles-auditoria.py`
- `scripts/qa/simular-conversao-pedido-sicoob.py`
- `scripts/qa/simular-convites-sicoob.py`
- `scripts/qa/simular-documentos-sicoob.py`
- `scripts/qa/simular-escopo-gerencial-sicoob.py`
- `scripts/qa/simular-escopo-orcamento-ativo.py`
- `scripts/qa/simular-financeiro-arte-sicoob.py`
- `scripts/qa/simular-kit-orcamento-sicoob.py`
- `scripts/qa/simular-logistica-canonica.py`
- `scripts/qa/simular-notification-preferences-auth.py`
- `scripts/qa/simular-outbox-aprovacao.py`
- `scripts/qa/simular-reacoes-favoritos-rls.py`
- `scripts/qa/simular-recompra-sicoob.py`
- `scripts/qa/simular-relatorios-agendados-cron.py`
- `scripts/qa/simular-salvamento-orcamento-atomico.py`
- `scripts/qa/simular-sla-pedido-sicoob.py`
- `scripts/qa/simular-taxonomia-marketing.py`
- `scripts/qa/simular-verba-e-sla-sicoob.py`
- `scripts/qa/simular-webhook-internal-auth.py`
- `scripts/regras_negocio/generate.py`
- `scripts/scan-rls-security.mjs`
- `scripts/seed-qa.mjs`
- `scripts/supabase_snapshot/snapshot.py`
- `scripts/test-rls-compliance.mjs`
- `scripts/test-rls.mjs`
- `scripts/validate-e2e-target.mjs`
- `src/components/admin/connections/ConnectionRowSourceBadge.tsx`
- `src/components/admin/connections/DataSourceDebugTab.tsx`
- `src/components/admin/connections/ExpectedKeysMatchPanel.tsx`
- `src/components/admin/connections/KeysValidationTab.tsx`
- `src/components/admin/connections/PerformanceReportPanel.tsx`
- `src/components/admin/connections/SupabaseConnectionsTab.tsx`
- `src/components/admin/connections/secretImpactMap.ts`
- `src/components/admin/connections/secretNormalizers.ts`
- `src/components/admin/connections/secretValidators.ts`
- `src/components/admin/connections/secretWhitelist.ts`
- `src/components/admin/security/DatabaseIntegrityCard.tsx`
- `src/components/admin/users/RoleAuditLogPanel.tsx`
- `src/hooks/useNotificationWebhooks.ts`
- `src/lib/rbac/route-matrix.ts`
- `src/lib/sensitive-masking.ts`
- `src/pages/admin/OwnershipAuditAdminPage.tsx`
- `supabase/cron/cron-config.sql`
- `supabase/functions/_shared/ai-usage.ts`
- `supabase/functions/_shared/audit-log.ts`
- `supabase/functions/_shared/auth.ts`
- `supabase/functions/_shared/authorize.ts`
- `supabase/functions/_shared/bot-protection.ts`
- `supabase/functions/_shared/catalog-client.ts`
- `supabase/functions/_shared/connection-test-runner.ts`
- `supabase/functions/_shared/credential-placeholder.ts`
- `supabase/functions/_shared/credentials.test.ts`
- `supabase/functions/_shared/credentials.ts`
- `supabase/functions/_shared/edge-authz-manifest.ts`
- `supabase/functions/_shared/external-db-telemetry.ts`
- `supabase/functions/_shared/internal-service-auth.ts`
- `supabase/functions/_shared/mfa.ts`
- `supabase/functions/_shared/public-endpoint-guard.ts`
- `supabase/functions/_shared/scheduled-report-data.ts`
- `supabase/functions/admin-audit-hook/index.ts`
- `supabase/functions/auth-integrity-check/index.ts`
- `supabase/functions/bi-share-dossier/contract.ts`
- `supabase/functions/bi-share-dossier/index.ts`
- `supabase/functions/bitrix-sync/index.ts`
- `supabase/functions/block-ip-temporarily/index.ts`
- `supabase/functions/cleanup-notifications/index.ts`
- `supabase/functions/collections-public-react/index.ts`
- `supabase/functions/collections-watcher/index.ts`
- `supabase/functions/comparison-price-watcher/index.ts`
- `supabase/functions/comparisons-public-react/index.ts`
- `supabase/functions/connection-tester/index.ts`
- `supabase/functions/connections-auto-test/index.ts`
- `supabase/functions/connections-health-check/index.ts`
- `supabase/functions/connections-hub-audit/index.ts`
- `supabase/functions/crm-db-bridge/creds_health.test.ts`
- `supabase/functions/crm-db-bridge/index.ts`
- `supabase/functions/detect-new-device/index.ts`
- `supabase/functions/dispatch-notification-queue/index.ts`
- `supabase/functions/e2e-cleanup/index.ts`
- `supabase/functions/error-monitor/index.ts`
- `supabase/functions/expert-chat/index.ts`
- `supabase/functions/external-db-bridge/index.ts`
- `supabase/functions/favorites-public-react/index.ts`
- `supabase/functions/favorites-watcher/index.ts`
- `supabase/functions/force-global-logout/index.ts`
- `supabase/functions/full-op-diagnostics/index.ts`
- `supabase/functions/generate-mockup/index.ts`
- `supabase/functions/github-credentials-test/index.ts`
- `supabase/functions/inbound-webhook-processor/index.ts`
- `supabase/functions/kit-public-view/index.ts`
- `supabase/functions/log-login-attempt/index.ts`
- `supabase/functions/magic-up-public-share/index.ts`
- `supabase/functions/manage-users/index.ts`
- `supabase/functions/mcp-keys-issue/index.ts`
- `supabase/functions/mcp-keys-issue/rls-isolation.test.ts`
- `supabase/functions/mcp-keys-revoke/index.ts`
- `supabase/functions/mcp-keys-rotate/index.ts`
- `supabase/functions/mcp-keys-update/index.ts`
- `supabase/functions/mcp-server/index.ts`
- `supabase/functions/monthly-health-report/index.ts`
- `supabase/functions/ownership-audit/index.ts`
- `supabase/functions/pre-login-ip-check/index.ts`
- `supabase/functions/process-batch-export/index.ts`
- `supabase/functions/process-queue/index.ts`
- `supabase/functions/process-scheduled-reports/index.ts`
- `supabase/functions/process-scheduled-reports/manual-send.ts`
- `supabase/functions/qa-block-monitor/index.ts`
- `supabase/functions/quote-approval/index.ts`
- `supabase/functions/quote-followup-reminders/index.ts`
- `supabase/functions/quote-price-attestation/handler.ts`
- `supabase/functions/quote-sync/index.ts`
- `supabase/functions/rate-limit-check/index.ts`
- `supabase/functions/retry-quote-bitrix-sync/index.ts`
- `supabase/functions/rls-audit/index.ts`
- `supabase/functions/rls-integration-tests/index.ts`
- `supabase/functions/rls-matrix-export/index.ts`
- `supabase/functions/seasonal-peak-reminders/index.ts`
- `supabase/functions/secrets-manager/index.ts`
- `supabase/functions/secrets-manager/list-contract.test.ts`
- `supabase/functions/semantic-search/index.ts`
- `supabase/functions/send-digest/index.ts`
- `supabase/functions/send-notification/index.ts`
- … +269 (lista completa em `context.json`)

## Funções SQL `SECURITY DEFINER` (rodam com privilégio do dono, ignoram RLS)

- `_can_act_on_behalf_of_others`
- `_cooperativa_verba_distribuida`
- `_trava_pa_da_verba`
- `accept_sicoob_invitation`
- `acquire_ai_quota`
- `add_product_novelty`
- `add_sicoob_order_invoice`
- `allocate_sicoob_consolidation_by_order_pa`
- `append_quote_history_note`
- `apply_local_quote_approval_response`
- `apply_local_quote_approval_response_core_20261013`
- `apply_optimization_action`
- `approve_quote_with_pdf_atomic`
- `approve_quote_with_pdf_atomic_core_20261013`
- `approve_sicoob_order`
- `archive_sicoob_approval_deliveries`
- `assert_aal2_for_privileged_write`
- `assert_pa_budget_value_authority`
- `assert_quote_content_editable`
- `assert_quote_transition`
- `assert_sicoob_approval_actor`
- `assert_sicoob_brand_actor`
- `audit_actor_email`
- `audit_all_rls_compliance`
- `audit_empty_rls_policies`
- `audit_mcp_api_keys_changes`
- `audit_ownership_orphans`
- `audit_rls_coverage`
- `audit_rls_matrix`
- `audit_sicoob_order_item_changes`
- `audit_sicoob_order_status_change`
- `audit_sicoob_rls_policies`
- `audit_user_role_changes`
- `auto_block_extreme_offenders`
- `auto_revoke_orphan_full_keys`
- `build_pending_digests`
- `bulk_update_quote_status_atomic`
- `bulk_update_quote_status_atomic_core_20261013`
- `can_approve_discount`
- `can_decide_limit_increase`
- `can_grant_mcp_full`
- `can_manage`
- `can_manage_connections`
- `can_manage_quote_scope`
- `can_manage_quotes`
- `can_view_all_sales`
- `can_view_audit_logs`
- `can_view_connections`
- `can_view_telemetry`
- `capture_sicoob_order_approval_policy`
- `check_ai_quota`
- `check_budget_availability`
- `check_hardening_status`
- `check_ip_access`
- `check_mcp_abuse_threshold`
- `check_order_constraints_trigger`
- `check_rate_limit`
- `check_rls_enabled`
- `check_security_health`
- `check_seller_cart_limit`
- `check_sicoob_access_matrix`
- `check_tables_rls`
- `check_telemetry_regression`
- `check_webhook_delivery_health`
- `claim_inbound_webhook_events`
- `claim_next_optimization`
- `claim_scheduled_notification`
- `claim_sicoob_approval_delivery`
- `claim_sicoob_export_jobs`
- `cleanup_discount_test_data`
- `cleanup_expired_collection_trash`
- `cleanup_expired_favorite_trash`
- `cleanup_expired_novelties`
- `cleanup_expired_public_comparisons`
- `cleanup_expired_step_up`
- `cleanup_old_notifications`
- `cleanup_rate_limits`
- `cleanup_security_logs`
- `cleanup_test_auth_orphans`
- `cleanup_webhook_logs`
- `cleanup_workspace_notification_alerts`
- `collect_sicoob_portal_health`
- `complete_optimization`
- `confirm_sicoob_order`
- `consolidate_sicoob_quotes`
- `consume_quote_price_attestation`
- `consume_step_up_token`
- `convert_quote_to_sicoob_order`
- `convert_quote_to_sicoob_order_core_20261013`
- `cooperativa_verba_distribuida`
- `create_default_notification_preferences`
- `create_organization_with_owner`
- `create_quote_version_atomic`
- `create_quote_version_atomic_core_20261013`
- `create_sicoob_approval_delegation`
- `create_sicoob_kit_quote`
- `create_sicoob_order_artwork_version`
- `create_sicoob_order_consolidation`
- `current_user_cooperativa_id`
- `current_user_pa_id`
- `decide_limit_increase_request`
- `decide_sicoob_order_artwork`
- `desativar_ausentes_espelho`
- `dispatch_bitrix_sync_full`
- `dispatch_digest_notifications`
- `dispatch_error_monitor`
- `dispatch_inbound_webhook_processor`
- `dispatch_notification_queue`
- `dispatch_quote_bitrix_retry`
- `dispatch_quote_webhook_event`
- `dispatch_scheduled_reports`
- `dispatch_seasonal_peak_reminders`
- `dispatch_sicoob_approval_worker`
- `dispatch_sicoob_connections_auto_test`
- `dispatch_sicoob_connections_health_check`
- `dispatch_sicoob_error_monitor`
- `dispatch_sicoob_export_worker`
- `dispatch_sicoob_external_db_keepalive`
- `dispatch_sicoob_monthly_health_report`
- `dispatch_sicoob_order_consolidation`
- `dispatch_sicoob_ownership_audit`
- `dispatch_sicoob_price_watchers`
- `dispatch_sicoob_quote_consolidation`
- `dispatch_sicoob_quote_followup`
- `dispatch_sincronizacao_cadastros`
- `distribute_sicoob_order_items`
- `duplicate_order_atomic`
- `e2e_cleanup_check_rate_limit`
- `enforce_created_by_owner`
- `enforce_seller_id_owner`
- `enforce_user_id_owner`
- `enqueue_due_sicoob_scheduled_exports`
- `enqueue_notification_push`
- `enqueue_optimization`
- `enqueue_sicoob_approval_event`
- `enqueue_sicoob_approval_notifications`
- `ensure_admin_audit_log_partitions`
- `ensure_default_favorite_list`
- `escalate_sicoob_order_above_board_ceiling`
- `execute_role_migration_batch`
- `fill_integration_credential_metadata`
- `finish_inbound_webhook_event`
- `finish_scheduled_notification`
- `finish_sicoob_approval_delivery`
- `fn_audit_config_change`
- `fn_audit_order_status_change`
- `freeze_sicoob_order_while_approval_pending`
- `generate_order_number`
- `generate_quote_number`
- `generate_secure_token`
- `generate_sicoob_performance_report`
- `get_active_novelties`
- `get_app_health_summary`
- `get_auto_test_job_status`
- `get_bundle_suggestions`
- `get_client_seasonality`
- `get_client_seasonality_para_lembrete`
- `get_client_top_products`
- `get_collections_weekly_count`
- `get_color_filters`
- `get_connection_failure_window_minutes`
- `get_connections_auto_test_interval`
- `get_connections_hub_operational_evidence`
- `get_enum_values`
- `get_favorites_weekly_count`
- `get_industry_benchmark_stats`
- `get_industry_seasonality`
- `get_industry_top_products`
- `get_novelties_stats`
- `get_platform_failure_metrics`
- `get_public_favorite_list`
- `get_public_favorite_reactions`
- `get_public_quote_approval`
- `get_query_telemetry_p95`
- `get_quote_save_idempotent_replay`
- `get_quote_token_by_value`
- `get_sicoob_access_state`
- `get_sicoob_approval_delivery_summary`
- `get_sicoob_consolidation_sellers`
- `get_sicoob_invitation`
- `get_sicoob_kit_quote_idempotency`
- `get_sicoob_order_approval_policy`
- `get_sicoob_order_items_distribution_balance`
- `get_sicoob_quote_reorder_idempotency`
- `get_sicoob_reorder_idempotency`
- `get_test_auth_integrity`
- `get_top_collected_products`
- `get_top_compared_products`
- `get_top_favorited_products`
- `get_unread_count`
- `get_user_cooperative_id`
- `get_user_org_ids`
- `get_user_pa_id`
- `get_user_recent_comparisons`
- `get_user_role`
- `get_user_singular_id`
- `grant_sicoob_brand_competence`
- `guard_mcp_api_keys_writes`
- `guard_quote_item_content_write`
- `guard_quote_personalization_content_write`
- `guard_quote_price_attestation`
- `guard_sicoob_approval_request_insert`
- `guard_sicoob_approval_status_transition`
- `handle_new_user`
- `has_org_role`
- `has_role`
- `increment_kit_template_usage`
- `increment_row_version`
- `increment_webhook_endpoint_metrics`
- `inspect_query_plan`
- `invalidate_used_approval_token`
- `is_admin`
- `is_admin_strict`
- `is_dev`
- `is_dnd_active`
- `is_gerente_pa`
- `is_gestor_compras`
- `is_kit_collaborator`
- `is_kit_owner`
- `is_manager_or_admin`
- `is_order_owner_or_admin`
- `is_org_member`
- `is_seller_only`
- `is_singular_buyer_for_quote`
- `is_supervisor_or_above`
- `is_vendedor`
- `is_vendedor_role`
- `issue_sicoob_invitation`
- `limpar_pre_login_ip_checks`
- `list_quotes_due_for_bitrix_retry`
- `list_sicoob_approval_delegate_candidates`
- `list_sicoob_pending_artworks_for_brand_actor`
- `log_access_denied`
- `log_admin_action`
- `log_full_scope_grant`
- `log_mcp_key_revocation`
- `log_mockup_prompt_change`
- `log_order_audit_event`
- `log_order_status_change`
- `log_quote_action`
- `log_quote_status_change`
- `log_rls_denial`
- `log_sicoob_admin_action`
- `lookup_request_id`
- `mark_all_notifications_read`
- `mark_notification_read`
- `mark_overdue_sicoob_payments`
- `mark_step_up_password_verified`
- `mcp_audit_actor`
- `monitor_sicoob_approval_worker`
- `move_collection_item_to_trash`
- `move_favorite_to_trash`
- `mutate_sicoob_order_item`
- `normalize_quote_parent_root`
- `notify_approval_status_change`
- `notify_discount_approval_request`
- `notify_hardening_regression`
- `notify_new_order`
- `notify_order_status_change`
- `notify_quote_client_response`
- `notify_quote_status_change`
- `notify_singular_quote_decision`
- `notify_singular_quote_submission`
- `pa_belongs_to_user_singular`
- `pa_budget_allocation_write_ok`
- `pa_budget_apply_state`
- `pa_budget_close_competence`
- `pa_budget_entry_scope_ok`
- `pa_budget_id_for_order`
- `pa_budget_move_order`
- `pa_budget_reconcile`
- `pa_budget_replace_allocations`
- `pa_budget_validate_allocations`
- `password_verification_hook`
- `permanent_delete_record`
- `prepare_sicoob_order_confirmation`
- `prevent_profile_role_change`
- `prevent_role_self_update`
- `probe_sicoob_portal_health`
- `protect_latest_quote_version_deletion`
- `protect_sicoob_approval_delegation`
- `protect_sicoob_approval_policy_version`
- `protect_sicoob_approval_request`
- `protect_sicoob_consolidation_records`
- `protect_sicoob_order_artwork_version`
- `protect_sicoob_order_consolidation_link`
- `protect_sicoob_order_payment`
- `provision_qa_accounts`
- `qa_preflight_check`
- `queue_sicoob_approval_escalation`
- `queue_sicoob_approval_notifications`
- `quote_approval_content_snapshot`
- `quote_approval_public_items`
- `reconcile_sicoob_approval_delivery`
- `reconciliar_estrutura_legada`
- `record_ai_workflow_run`
- `record_dev_route_telemetry`
- `record_mcp_access_violation`
- `record_platform_failure`
- `record_public_token_failure`
- `record_quote_bitrix_sync`
- `record_quote_bitrix_sync_failure`
- `record_sicoob_delivery_receipt`
- `record_sicoob_order_payment`
- `record_sicoob_order_status_event`
- `redeem_coupon`
- `refresh_mv_benchmark_setorial`
- `refresh_sicoob_order_sla_status`
- `refresh_sicoob_reorder_quote`
- `refund_sicoob_order_payment`
- `register_quote_price_attestation`
- `register_sicoob_clean_document`
- `registrar_ajuste_verba_pa`
- `registrar_entrega_webhook_config`
- `registrar_test_suite_run`
- `reject_sicoob_order`
- `reject_sicoob_order_without_approval`
- `reorder_sicoob_order_as_quote`
- `reorder_sicoob_order_as_quote_legacy_20260927`
- `reorder_sicoob_quote_as_quote`
- `repair_ownership_orphans`
- `request_discount_approval_atomic`
- `request_discount_approval_atomic_core_20261013`
- `request_sicoob_order_approval`
- `request_step_up_challenge`
- `require_sicoob_artwork_before_production`
- `require_sicoob_invitation_account`
- `reset_optimization_queue`
- `resolve_sicoob_approval_authority`
- `respond_discount_approval_atomic`
- `respond_discount_approval_atomic_core_20261013`
- `restore_record`
- `retry_failed_webhook_deliveries`
- `retry_own_sicoob_export_job`
- `review_art_attachment`
- `revoke_sicoob_approval_delegation`
- `revoke_sicoob_brand_competence`
- `revoke_sicoob_invitation`
- `revoke_sicoob_user_access`
- `rotate_quote_approval_evidence_key`
- `search_products_semantic`
- `search_records_rerank`
- `seed_discount_test_users`
- `seed_qa_scenario`
- `send_notification`
- `set_art_attachment_version`
- `set_connection_failure_window_minutes`
- `set_connections_auto_test_interval`
- `set_custom_kit_pinned`
- `set_quote_hierarchy`
- `sicoob_actor_can_approve`
- `sicoob_actor_can_manage_consolidation`
- `sicoob_actor_can_manage_finance`
- `sicoob_actor_can_manage_fulfillment`
- `sicoob_actor_can_receive_consolidation`
- `sicoob_actor_can_receive_destination`
- `sicoob_actor_can_request_approval`
- `sicoob_actor_can_view_all_consolidation`
- `sicoob_actor_has_active_approval_delegation`
- `sicoob_actor_has_brand_competence`
- `sicoob_actor_is_active`
- `sicoob_assert_current_reorder_items`
- `sicoob_budget_close_blockers`
- `sicoob_current_actor_approval_authority`
- `sicoob_current_actor_can_approve_order`
- `sicoob_current_actor_can_issue_invitation`
- `sicoob_current_actor_can_manage_consolidation`
- `sicoob_current_actor_can_manage_fulfillment`
- `sicoob_current_actor_can_read_order`
- `sicoob_current_actor_can_receive_consolidation`
- `sicoob_current_actor_can_receive_destination`
- `sicoob_current_actor_can_view_all_consolidation`
- `sicoob_export_orders_for_actor`
- `sicoob_inviter_can_issue`
- `sicoob_open_order_incident`
- `sicoob_order_exceeds_board_ceiling`
- `sicoob_order_incident_before_write`
- `sicoob_pa_notification_settings_set`
- `sicoob_pa_slack_webhook`
- `sicoob_transition_order_incident`
- `snapshot_hardening_status`
- `soft_delete_record`
- `submit_quote_response`
- `submit_signed_quote_response`
- `sync_external_connections_from_credentials`
- `tg_cooperativa_budget_not_below_distributed`
- `tg_pa_budget_entries_competencia_aberta`
- `tg_pa_budget_entries_immutable`
- `tg_pa_budget_respects_cooperativa_ceiling`
- `tg_pa_transfer_respects_cooperativa_ceiling`
- `tg_quote_respects_pa_alcada`
- `tg_recalc_pa_budget_states`
- `tg_set_order_cost_center`
- `tg_sicoob_order_budget_after_insert`
- `tg_sync_pa_budget_planejada`
- `tg_validate_order_allocations`
- `trg_auto_revoke_mcp_on_role_loss`
- `trg_sync_external_connections`
- `trg_workspace_notification_push`
- `trim_connection_test_history`
- `upsert_sicoob_order_shipment`
- `user_can_access_cooperativa`
- `user_can_access_pa`
- `user_is_comprador_singular`
- `validate_discount_approval_status`
- `validate_ip_access_control`
- `validate_mcp_key`
- `validate_order_status`
- `validate_quote_real_discount`
- `validate_scheduled_report_email`
- `validate_secret_rotation_action_type`
- `validate_sicoob_approval_delegate_role`
- `validate_sicoob_order_budget`
- `validate_sicoob_order_document`
- `validate_status_fields`
- `verificar_acesso_por_ip`
- `verify_quote_approval_signature`
- `verify_step_up_otp`

## Edge functions públicas (sem JWT — qualquer um chama)

- `expert-chat`
- `external-db-bridge`
- `crm-db-bridge`
- `sincronizar-cadastros-externos`
- `error-monitor`
- `qa-block-monitor`
- `bitrix-sync`
- `migrate-helper`
- `sicoob-approval-notifications`
- `quote-approval`
- `send-notification`
- `process-batch-export`
- `monthly-health-report`
- `cleanup-notifications`
- `process-queue`
- `send-digest`
- `process-scheduled-reports`
- `send-scheduled-reports`
- `quote-followup-reminders`
- `retry-quote-bitrix-sync`
- `seasonal-peak-reminders`
- `connections-health-check`
- `collections-watcher`
- `favorites-watcher`
- `comparison-price-watcher`
- `ownership-audit`
- `webhook-dispatcher`
- `dispatch-notification-queue`
- `connections-auto-test`
- `health-check`
- `pre-login-ip-check`
- `webhook-inbound`
- `inbound-webhook-processor`
- `external-connections-sync`
- `quote-sync`
- `detect-new-device`
- `kit-ai-builder`
- `kit-identity-suggest`
- `magic-up-public-share`
- `mcp-server`
- `e2e-cleanup`

## Rotas protegidas no front

| Rota | Guard | Roles | Arquivo |
|---|---|---|---|
| /admin/verbas | AdminRoute |  | `tests/security/mfa-enrollment-sem-redirect.test.tsx` |
| /app | ProtectedRoute |  | `scripts/ai-context/gerar.unit.mjs` |
| /privada | ProtectedRoute |  | `scripts/ai-context/gerar.unit.mjs` |

Guards usados: AdminRoute, Protected, ProtectedRoute

Middleware matcher (Next.js): nenhum

## Grants / Revokes (agrupados por role e privilégio)

| Ação | Para/De | Privilégios | Objetos |
|---|---|---|---|
| grant | anon, authenticated | execute | `get_sicoob_invitation` |
| grant | anon, authenticated, service_role | execute | `search_products_semantic`, `get_public_quote_approval`, `submit_quote_response`, `submit_signed_quote_response`, `get_quote_token_by_value`, `set_postgrest_request_timeout`, `get_public_favorite_list`, `get_public_favorite_reactions`, `get_public_favorite_reactions` |
| grant | authenticated | delete | `webhook_configs` |
| grant | authenticated | execute | `seed_discount_test_users`, `cleanup_discount_test_data`, `get_bundle_suggestions`, `get_client_top_products`, `get_industry_top_products`, `get_industry_benchmark_stats`, `get_web_vitals_summary`, `check_hardening_status`, `get_top_favorited_products`, `get_favorites_weekly_count`, `set_connections_auto_test_interval`, `get_connections_auto_test_interval`, `set_connection_failure_window_minutes`, `get_connection_failure_window_minutes`, `get_auto_test_job_status` … +154 |
| grant | authenticated | insert, select | `telemetry_events`, `telemetry_logs` |
| grant | authenticated | insert, update, delete | `audit_evidence` |
| grant | authenticated | select | `test_suites_runs`, `sicoob_approval_delegations`, `sicoob_invitations`, `sicoob_invitation_events`, `pa_budgets`, `cooperativa_budgets`, `catalog_marketing_terms`, `catalog_marketing_term_usage`, `sicoob_rls_audit_logs`, `access_blocked_log`, `sincronizacoes_execucoes`, `espelho_fornecedores`, `espelho_transportadoras`, `espelho_colaboradores`, `monthly_health_reports` … +9 |
| grant | authenticated | select, delete | `user_passkeys` |
| grant | authenticated | select, insert | `quote_save_idempotency`, `search_analytics`, `search_analytics`, `pa_budget_entries`, `limit_increase_requests` |
| grant | authenticated | select, insert, update | `cost_centers`, `notification_channels` |
| grant | authenticated | select, insert, update, delete | `notification_preferences`, `quote_save_idempotency`, `catalog_marketing_terms`, `catalog_product_marketing`, `pa_budget_allocations`, `sicoob_centrais`, `ai_workflows`, `notification_templates`, `component_media`, `seller_bitrix_map`, `sicoob_campaigns` |
| grant | authenticated, anon | execute | `search_products_semantic`, `can_view_audit_logs`, `can_view_telemetry`, `can_view_connections`, `can_manage_connections` |
| grant | authenticated, service_role | execute | `get_web_vitals_regression`, `audit_ownership_orphans`, `audit_rls_coverage`, `audit_rls_matrix`, `audit_security_definer_acl`, `assert_database_auditor`, `audit_rls_matrix`, `audit_rls_coverage`, `check_tables_rls`, `audit_actor_email`, `copy_group_personalization_to_product`, `create_quote_version_atomic`, `consume_step_up_token`, `log_full_scope_grant`, `log_rls_denial` … +58 |
| grant | authenticated, service_role | select | `v_full_scope_grants`, `catalog_marketing_term_usage`, `pa_budget_adjustments`, `pa_budget_adjustments` |
| grant | authenticated, service_role | select, insert, update, delete | `personalization_simulations` |
| grant | postgres, service_role | execute | `retry_failed_webhook_deliveries`, `cleanup_webhook_logs`, `auto_revoke_orphan_full_keys`, `cleanup_webhook_logs`, `retry_failed_webhook_deliveries`, `cleanup_webhook_logs` |
| grant | service_role | all | `telemetry_events`, `telemetry_logs`, `test_suites_runs`, `notification_preferences`, `search_analytics`, `search_analytics`, `limit_increase_requests`, `sincronizacoes_execucoes`, `espelho_fornecedores`, `espelho_transportadoras`, `espelho_colaboradores`, `user_passkeys`, `audit_evidence`, `health_probe_runs`, `test_suites_runs` … +7 |
| grant | service_role | execute | `cleanup_old_notifications`, `record_public_token_failure`, `check_sicoob_access_matrix`, `cleanup_test_auth_orphans`, `qa_preflight_check`, `public`, `check_tables_rls`, `refresh_mv_benchmark_setorial`, `reorder_sicoob_order_as_quote`, `create_sicoob_order_artwork_version`, `create_sicoob_kit_quote`, `get_sicoob_reorder_idempotency`, `reorder_sicoob_order_as_quote`, `get_sicoob_kit_quote_idempotency`, `create_sicoob_kit_quote` … +120 |
| grant | service_role | insert | `access_blocked_log`, `pa_budget_adjustments`, `pa_budget_adjustments` |
| grant | service_role | select | `quote_approval_evidence_keys`, `sicoob_approval_delivery_archive` |
| grant | service_role | select, insert, update | `monthly_health_reports`, `monthly_health_reports` |
| grant | service_role | select, insert, update, delete | `sicoob_approval_deliveries`, `scheduled_notifications`, `scheduled_notifications`, `webauthn_challenges`, `pre_login_ip_checks` |
| grant | service_role | select,insert,update,delete | `sicoob_approval_worker_dispatches` |
| grant | service_role, authenticated | execute | `record_mcp_access_violation` |
| grant | supabase_auth_admin, service_role | execute | `create_default_notification_preferences` |
| revoke | PUBLIC | all | `cleanup_old_notifications`, `get_web_vitals_summary`, `get_web_vitals_regression`, `retry_failed_webhook_deliveries`, `cleanup_webhook_logs`, `set_connections_auto_test_interval`, `set_connection_failure_window_minutes`, `get_auto_test_job_status`, `check_telemetry_regression`, `log_full_scope_grant`, `log_access_denied`, `record_dev_route_telemetry`, `auto_revoke_orphan_full_keys`, `log_rls_denial`, `audit_ownership_orphans` … +143 |
| revoke | PUBLIC | execute | `check_sicoob_access_matrix`, `public`, `can_manage`, `can_view_all_sales`, `get_user_org_ids`, `has_role`, `is_admin`, `is_dev`, `is_kit_collaborator`, `is_kit_owner`, `is_supervisor_or_above`, `can_manage`, `can_view_all_sales`, `current_user_cooperativa_id`, `current_user_pa_id` … +11 |
| revoke | PUBLIC, anon | all | `check_hardening_status`, `record_mcp_access_violation`, `assert_database_auditor`, `v_full_scope_grants`, `copy_group_personalization_to_product`, `create_quote_version_atomic`, `personalization_simulations`, `convert_quote_to_sicoob_order`, `mutate_sicoob_order_item`, `consolidate_sicoob_quotes`, `upsert_sicoob_order_shipment`, `ensure_default_favorite_list`, `retry_own_sicoob_export_job`, `bulk_update_quote_status_atomic`, `request_discount_approval_atomic` … +104 |
| revoke | PUBLIC, anon | execute | `is_order_owner_or_admin`, `consume_step_up_token`, `log_full_scope_grant`, `log_rls_denial`, `audit_security_definer_acl`, `audit_security_definer_acl`, `can_manage`, `get_user_pa_id`, `get_user_cooperative_id`, `get_user_singular_id`, `is_kit_owner`, `is_kit_collaborator`, `can_view_all_sales`, `current_user_cooperativa_id`, `current_user_pa_id` … +8 |
| revoke | PUBLIC, anon, authenticated | all | `cleanup_security_logs`, `check_mcp_abuse_threshold`, `is_gestor_compras`, `is_gerente_pa`, `is_vendedor_role`, `current_user_pa_id`, `current_user_cooperativa_id`, `refresh_mv_benchmark_setorial`, `audit_rls_matrix`, `audit_rls_coverage`, `check_tables_rls`, `check_sicoob_access_matrix`, `audit_actor_email`, `get_enum_values`, `check_rls_enabled` … +132 |
| revoke | PUBLIC, anon, authenticated | execute | `validate_order_status`, `log_order_status_change`, `record_public_token_failure`, `search_products_semantic`, `check_rate_limit`, `increment_webhook_endpoint_metrics`, `tg_sync_pa_budget_planejada`, `tg_recalc_pa_budget_states`, `tg_pa_budget_entries_immutable`, `tg_pa_budget_entries_competencia_aberta`, `tg_set_order_cost_center`, `tg_validate_order_allocations`, `tg_sicoob_order_budget_after_insert` |
| revoke | PUBLIC, anon, authenticated, service_role | all | `guard_profile_authority_fields`, `convert_quote_to_sicoob_order_core_20261013`, `create_quote_version_atomic_core_20261013`, `apply_local_quote_approval_response_core_20261013`, `bulk_update_quote_status_atomic_core_20261013`, `approve_quote_with_pdf_atomic_core_20261013`, `request_discount_approval_atomic_core_20261013`, `respond_discount_approval_atomic_core_20261013`, `handle_row_version`, `guard_quote_governance_write`, `assert_quote_content_editable`, `guard_quote_item_content_write`, `guard_quote_personalization_content_write`, `assert_quote_transition`, `webhook_retry_claims` … +6 |
| revoke | PUBLIC,anon,authenticated | all | `enqueue_sicoob_approval_event`, `claim_sicoob_approval_delivery`, `validate_sicoob_order_document`, `preserve_sicoob_artwork_requirement`, `sicoob_approval_worker_dispatches`, `dispatch_sicoob_approval_worker`, `monitor_sicoob_approval_worker`, `register_sicoob_clean_document`, `validate_sicoob_order_document`, `register_sicoob_clean_document` |
| revoke | anon | all | `get_webhook_delivery_summary`, `get_app_health_summary`, `lookup_request_id`, `sales_goals`, `notification_preferences`, `pa_budgets`, `cooperativa_budgets`, `catalog_marketing_terms`, `catalog_product_marketing`, `catalog_marketing_term_usage`, `sicoob_rls_audit_logs`, `search_analytics`, `search_analytics`, `normalize_search_analytics_insert`, `normalize_search_analytics_insert` … +62 |
| revoke | anon | execute | `check_sicoob_access_matrix`, `public`, `sync_external_connections_from_credentials`, `sync_external_connections_from_credentials`, `seed_qa_scenario`, `send_notification`, `ensure_default_favorite_list`, `acquire_ai_quota`, `create_organization_with_owner`, `generate_sicoob_performance_report` |
| revoke | anon | select, insert, update | `integration_credentials` |
| revoke | anon, authenticated | all | `sicoob_approval_delegations`, `sicoob_actor_can_approve`, `webauthn_challenges`, `sicoob_actor_can_approve`, `sicoob_brand_competences` |
| revoke | anon, authenticated | execute | `cleanup_old_notifications`, `inspect_query_plan`, `cleanup_test_auth_orphans`, `archive_old_admin_audit_logs`, `audit_all_rls_compliance`, `audit_sicoob_rls_policies`, `auto_block_extreme_offenders`, `auto_revoke_orphan_full_keys`, `cleanup_discount_test_data`, `cleanup_expired_collection_trash`, `cleanup_expired_favorite_trash`, `cleanup_expired_public_comparisons`, `cleanup_expired_step_up`, `cleanup_old_notifications`, `cleanup_rate_limits` … +19 |
| revoke | anon, authenticated | insert | `favorite_item_reactions` |
| revoke | anon, authenticated | insert, update | `user_passkeys` |
| revoke | anon, authenticated | insert, update, delete | `discount_approval_requests`, `quote_history` |
| revoke | anon, authenticated | truncate | `password_reset_requests`, `audit_log` |
| revoke | anon, authenticated | update, delete, truncate | `sicoob_order_history` |
| revoke | authenticated | all | `search_analytics`, `normalize_search_analytics_insert`, `normalize_search_analytics_insert`, `process_export_queue_v3`, `dispatch_sicoob_price_watchers`, `dispatch_sicoob_quote_followup`, `dispatch_sicoob_ownership_audit`, `dispatch_sincronizacao_cadastros`, `monthly_health_reports`, `dispatch_sicoob_monthly_health_report`, `dispatch_sicoob_error_monitor`, `get_client_seasonality_para_lembrete`, `dispatch_seasonal_peak_reminders`, `desativar_ausentes_espelho`, `process_export_queue_v3` … +18 |
| revoke | authenticated | execute | `check_sicoob_access_matrix` |
| revoke | authenticated | insert, update, delete | `pa_budgets`, `cooperativa_budgets` |
| revoke | authenticated | select, insert, update | `integration_credentials` |
| revoke | authenticated, anon | all | `e2e_cleanup_check_rate_limit` |
| revoke | authenticated, anon | insert, update, delete | `sicoob_quote_reorder_requests` |
| revoke | authenticated, anon | select | `pa_notification_settings` |
| revoke | authenticated, anon, PUBLIC | insert, update, delete | `sicoob_order_item_destinations` |
| revoke | public | all | `seed_discount_test_users`, `cleanup_discount_test_data`, `search_products_semantic`, `audit_rls_coverage`, `audit_rls_matrix` |
| revoke | public | execute | `cleanup_test_auth_orphans` |
| revoke | public, anon | all | `execute_role_migration_batch` |
| revoke | public, anon, authenticated | all | `record_public_token_failure`, `enqueue_notification_push`, `trg_workspace_notification_push` |
| revoke | service_role | all | `process_export_queue_v3` |

## Riscos de acesso detectados

| Tabela | Problema | Arquivos |
|---|---|---|
| `catalog_marketing_term_usage` | acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/hooks/useCatalogMarketing.ts` |
| `scheduled_notifications` | front faz UPDATE mas nenhuma política RLS permite UPDATE → vai falhar/retornar vazio para usuários | `src/hooks/useNotificationOmnichannel.ts` |
| `sicoob_budget_audit` | acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/services/sicoob/budgetService.ts` |
| `sicoob_order_settlement_audit` | acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/services/sicoob/budgetService.ts` |
| `v_full_scope_grants` | acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/components/admin/security/keys/audit/useFullScopeGrants.ts` |
| `v_sicoob_hierarchy` | acessada do front (1 arquivo(s)) sem RLS (não encontrado) | `src/components/sicoob/HierarchyPath.tsx` |

## Multi-tenancy

- Chave de tenant: **`company_id`** presente em 5 tabela(s): `company_contacts`, `company_addresses`, `seller_carts`, `espelho_fornecedores`, `espelho_transportadoras`
- Cobertura: 2% das tabelas. Abaixo de 60% — isolamento provavelmente por usuário (auth.uid()) ou misto; não flagado por tabela.

## Soft delete (registros 'apagados' continuam na tabela — filtre!)

| Tabela | Coluna |
|---|---|
| `webhook_configs` | `is_active` |
| `push_subscriptions` | `is_active` |
| `profiles` | `is_active` |
| `profiles` | `deleted_at` |
| `personalization_techniques` | `is_active` |
| `quotes` | `deleted_at` |
| `quotes` | `is_active` |
| `personalization_locations` | `is_active` |
| `personalization_sizes` | `is_active` |
| `product_components` | `is_active` |
| `product_components` | `deleted_at` |
| `product_component_locations` | `is_active` |
| `product_component_locations` | `deleted_at` |
| `product_component_location_techniques` | `is_active` |
| `product_groups` | `is_active` |
| `product_groups` | `deleted_at` |
| `product_group_components` | `is_active` |
| `product_group_locations` | `is_active` |
| `product_group_location_techniques` | `is_active` |
| `products` | `deleted_at` |
| `achievements` | `is_active` |
| `store_rewards` | `is_active` |
| `user_rewards` | `is_active` |
| `scheduled_reports` | `is_active` |
| `user_allowed_ips` | `is_active` |
| `geo_allowed_countries` | `is_active` |
| `clients` | `deleted_at` |
| `suppliers` | `deleted_at` |
| `categories` | `deleted_at` |
| `companies` | `is_active` |
| `company_contacts` | `is_active` |
| `color_groups` | `is_active` |
| `color_variations` | `is_active` |
| `color_nuances` | `is_active` |
| `product_novelties` | `is_active` |
| `ip_whitelist` | `is_active` |
| `city_whitelist` | `is_active` |
| `mockup_prompt_configs` | `is_active` |
| `category_icons` | `is_active` |
| `organizations` | `is_active` |
| `kit_templates` | `is_active` |
| `outbound_webhooks` | `active` |
| `inbound_webhook_endpoints` | `active` |
| `favorite_items_trash` | `deleted_at` |
| `collection_items_trash` | `deleted_at` |
| `cooperativas` | `is_active` |
| `postos_atendimento` | `is_active` |
| `scheduled_exports` | `is_active` |
| `product_categories` | `is_active` |
| `product_categories` | `deleted_at` |
| `singulares` | `is_active` |
| `cooperativas_parceiras` | `is_active` |
| `newsletter_subscribers` | `is_active` |
| `coupons` | `is_active` |
| `cms_banners` | `is_active` |
| `cms_sections` | `is_active` |
| `pa_singularidades` | `is_active` |
| `pontos_atendimento` | `is_active` |
| `portfolio_items` | `is_active` |
| `notification_channels` | `is_active` |
| `pa_notification_settings` | `is_active` |
| `sicoob_approval_policies` | `is_active` |
| `quote_approval_evidence_keys` | `is_active` |
| `sicoob_approval_delivery_archive` | `archived_at` |
| `catalog_marketing_terms` | `is_active` |
| `cost_centers` | `ativo` |
| `industry_recommendations` | `is_active` |
| `espelho_fornecedores` | `ativo` |
| `espelho_transportadoras` | `ativo` |
| `espelho_colaboradores` | `ativo` |
| `seller_bitrix_map` | `ativo` |

## Auditoria (colunas de rastreio)

| Tabela | Colunas |
|---|---|
| `notification_templates` | `created_at`, `updated_at`, `updated_by` |
| `webhook_configs` | `created_at`, `updated_at` |
| `webhook_logs` | `created_at` |
| `push_subscriptions` | `created_at` |
| `profiles` | `created_at`, `updated_at` |
| `bitrix_clients` | `created_at`, `updated_at` |
| `bitrix_deals` | `created_at` |
| `personalization_techniques` | `created_at`, `updated_at` |
| `quotes` | `created_at`, `updated_at` |
| `quote_items` | `created_at`, `updated_at` |
| `quote_item_personalizations` | `created_at`, `updated_at` |
| `personalization_locations` | `created_at` |
| `personalization_sizes` | `created_at` |
| `product_components` | `created_at`, `updated_at` |
| `product_component_locations` | `created_at`, `updated_at` |
| `product_component_location_techniques` | `created_at` |
| `product_groups` | `created_at`, `updated_at` |
| `product_group_members` | `created_at`, `updated_at` |
| `product_group_components` | `created_at` |
| `product_group_locations` | `created_at` |
| `product_group_location_techniques` | `created_at` |
| `personalization_simulations` | `created_at`, `updated_at` |
| `expert_conversations` | `created_at`, `updated_at` |
| `expert_messages` | `created_at` |
| `seller_gamification` | `created_at`, `updated_at` |
| `achievements` | `created_at` |
| `quote_history` | `created_at` |
| `quote_approval_tokens` | `created_at`, `updated_at` |
| `orders` | `created_at`, `updated_at` |
| `order_items` | `created_at` |
| `order_history` | `created_at` |
| `sales_goals` | `created_at`, `updated_at` |
| `sync_jobs` | `created_at`, `created_by` |
| `quote_comments` | `created_at`, `updated_at` |
| `user_filter_presets` | `created_at` |
| `store_rewards` | `created_at` |
| `user_onboarding` | `created_at`, `updated_at` |
| `scheduled_reports` | `created_at`, `updated_at` |
| `analytics_events` | `created_at`, `updated_at` |
| `audit_trail` | `created_at`, `updated_at` |
| `cache_entries` | `created_at`, `updated_at` |
| `feature_flags` | `created_at`, `updated_at` |
| `optimization_logs` | `created_at`, `updated_at` |
| `rate_limits` | `created_at`, `updated_at` |
| `redis_config` | `created_at`, `updated_at` |
| `template_versions` | `created_at`, `updated_at` |
| `two_factor_secrets` | `created_at`, `updated_at` |
| `websocket_sessions` | `created_at`, `updated_at` |
| `roles` | `created_at` |
| `user_2fa_settings` | `created_at`, `updated_at` |
| `user_allowed_ips` | `created_at`, `created_by` |
| `login_attempts` | `created_at` |
| `user_known_devices` | `created_at` |
| `device_login_notifications` | `created_at` |
| `user_passkeys` | `created_at` |
| `geo_allowed_countries` | `created_at`, `created_by` |
| `security_settings` | `updated_at`, `updated_by` |
| `collections` | `created_at`, `updated_at` |
| `companies` | `created_at`, `created_by`, `updated_at`, `updated_by` |
| `company_contacts` | `created_at`, `updated_at` |
| `contact_phones` | `created_at` |
| `contact_emails` | `created_at` |
| `company_addresses` | `created_at`, `updated_at` |
| `color_groups` | `created_at`, `updated_at` |
| `color_variations` | `created_at`, `updated_at` |
| `color_nuances` | `created_at`, `updated_at` |
| `product_novelties` | `created_at`, `updated_at` |
| `future_stock_entries` | `created_at`, `created_by`, `updated_at`, `updated_by` |
| `follow_up_reminders` | `created_at` |
| `simulator_wizard_drafts` | `created_at`, `updated_at` |
| `seller_carts` | `created_at`, `updated_at` |
| `seller_cart_items` | `created_at`, `updated_at` |
| `magic_up_generations` | `created_at` |
| `mockup_templates` | `created_at`, `updated_at` |
| `generated_mockups` | `created_at` |
| `ip_whitelist` | `created_at`, `created_by`, `updated_at` |
| `city_whitelist` | `created_at`, `created_by`, `updated_at` |
| `access_blocked_log` | `created_at` |
| `access_security_settings` | `updated_at`, `updated_by` |
| `mockup_prompt_configs` | `created_at`, `updated_at` |
| `cart_templates` | `created_at`, `updated_at` |
| `mockup_drafts` | `created_at`, `updated_at` |
| `category_icons` | `created_at`, `updated_at` |
| `product_views` | `created_at` |
| `query_telemetry` | `created_at` |
| `video_variant_links` | `created_at` |
| `organizations` | `created_at`, `updated_at` |
| `organization_members` | `created_at`, `updated_at` |
| `saved_filters` | `created_at`, `updated_at` |
| `quote_templates` | `created_at`, `created_by`, `updated_at` |
| `custom_kits` | `created_at`, `updated_at` |
| `kit_share_tokens` | `created_at`, `updated_at` |
| `permissions` | `created_at`, `updated_at` |
| `role_permissions` | `created_at` |
| `component_media` | `created_at`, `updated_at` |
| `workspace_notifications` | `created_at` |
| `voice_command_logs` | `created_at` |
| `ai_usage_logs` | `created_at` |
| `ai_usage_quotas` | `created_at`, `updated_at` |
| `collection_items` | `created_at` |
| `seller_discount_limits` | `created_at`, `updated_at` |
| `discount_approval_requests` | `created_at`, `updated_at` |
| `request_rate_limits` | `created_at`, `updated_at` |
| `bot_detection_log` | `created_at` |
| `ip_access_control` | `created_at`, `created_by`, `updated_at` |
| `art_file_attachments` | `created_at`, `updated_at` |
| `product_sync_logs` | `created_at` |
| `search_analytics` | `created_at` |
| `saved_trends_views` | `created_at`, `updated_at` |
| `ai_insights_cache` | `created_at` |
| `ai_usage_events` | `created_at` |
| `kit_variants` | `created_at`, `updated_at` |
| `kit_collaborators` | `created_at`, `updated_at` |
| `kit_comments` | `created_at`, `updated_at` |
| `kit_templates` | `created_at`, `created_by`, `updated_at` |
| `public_token_failures` | `created_at` |
| `hardening_health_snapshots` | `created_at` |
| `external_connections` | `created_at`, `created_by`, `updated_at` |
| `outbound_webhooks` | `created_at`, `created_by`, `updated_at` |
| `inbound_webhook_endpoints` | `created_at`, `created_by`, `updated_at` |
| `mcp_api_keys` | `created_at`, `created_by`, `updated_at` |
| `connection_test_history` | `created_at` |
| `favorite_lists` | `created_at`, `updated_at` |
| `favorite_items` | `updated_at` |
| `favorite_item_reactions` | `created_at` |
| `collection_item_reactions` | `created_at` |
| `user_comparisons` | `created_at`, `updated_at` |
| `comparison_reactions` | `created_at` |
| `user_preferences` | `created_at`, `updated_at` |
| `magic_up_campaigns` | `created_at`, `updated_at` |
| `magic_up_brand_kits` | `created_at`, `updated_at` |
| `magic_up_comments` | `created_at` |
| `magic_up_reactions` | `created_at` |
| `magic_up_public_shares` | `created_at`, `updated_at` |
| `integration_credentials` | `created_at`, `updated_at`, `updated_by` |
| `system_settings` | `created_at`, `updated_at`, `updated_by` |
| `admin_settings` | `created_at`, `updated_at`, `updated_by` |
| `product_price_freshness_overrides` | `created_at`, `updated_at`, `updated_by` |
| `optimization_queue` | `created_at`, `created_by`, `updated_at` |
| `optimization_queue_runs` | `created_at` |
| `external_connections_sync_log` | `created_at` |
| `step_up_challenges` | `created_at` |
| `step_up_tokens` | `created_at` |
| `step_up_audit_log` | `created_at` |
| `mcp_access_violations` | `created_at` |
| `mcp_key_auto_revocations` | `created_at`, `created_by` |
| `role_migration_batches` | `created_at` |
| `role_migration_items` | `created_at` |
| `rls_denial_log` | `created_at` |
| `ownership_repair_logs` | `created_at` |
| `e2e_cleanup_audit` | `created_at` |
| `e2e_cleanup_rate_limit` | `updated_at` |
| `file_scan_logs` | `created_at` |
| `cooperativas` | `created_at`, `updated_at` |
| `postos_atendimento` | `created_at`, `updated_at` |
| `cooperativa_budgets` | `created_at`, `updated_at` |
| `pa_budgets` | `created_at`, `updated_at` |
| `sicoob_orders` | `created_at`, `created_by`, `updated_at` |
| `sicoob_order_items` | `created_at` |
| `sicoob_order_history` | `created_at` |
| `sicoob_approval_requests` | `created_at`, `updated_at` |
| `sicoob_order_item_logs` | `created_at` |
| `order_logistics_tracking` | `created_at`, `created_by`, `updated_at` |
| `order_invoices` | `created_at`, `created_by`, `updated_at` |
| `order_payments` | `created_at`, `created_by`, `updated_at` |
| `order_pilot_approvals` | `created_at`, `created_by`, `updated_at` |
| `order_comments` | `created_at`, `updated_at` |
| `order_templates` | `created_at`, `updated_at` |
| `order_template_items` | `created_at` |
| `order_logistics` | `created_at`, `updated_at` |
| `logistics_tracking` | `created_at`, `created_by` |
| `order_consolidations` | `created_at`, `updated_at` |
| `quote_consolidations` | `created_at`, `updated_at` |
| `notifications` | `created_at`, `updated_at` |
| `export_jobs` | `created_at`, `updated_at` |
| `export_audit_log` | `created_at` |
| `scheduled_exports` | `created_at`, `updated_at` |
| `product_categories` | `created_at`, `updated_at` |
| `singulares` | `created_at`, `updated_at` |
| `cooperativas_parceiras` | `created_at`, `updated_at` |
| `newsletter_subscribers` | `created_at`, `updated_at` |
| `coupons` | `created_at`, `updated_at` |
| `campaigns` | `created_at`, `updated_at` |
| `cms_banners` | `created_at`, `updated_at` |
| `cms_sections` | `created_at`, `updated_at` |
| `telemetry_logs` | `created_at` |
| `pa_singularidades` | `created_at`, `updated_at` |
| `pontos_atendimento` | `created_at`, `updated_at` |
| `limit_increase_requests` | `created_at`, `updated_at` |
| `qa_releases` | `created_at`, `updated_at` |
| `qa_release_evidences` | `created_at` |
| `qa_run_steps` | `created_at` |
| `sicoob_manager_audit` | `created_at` |
| `cart_items` | `created_at`, `updated_at` |
| `cms_config` | `created_at`, `updated_at` |
| `blog_posts` | `created_at`, `updated_at` |
| `portfolio_items` | `created_at`, `updated_at` |
| `notification_channels` | `created_at` |
| `notification_digests` | `created_at` |
| `scheduled_notifications` | `created_at`, `updated_at` |
| `notification_logs` | `created_at` |
| `order_approval_history` | `created_at` |
| `pa_category_thresholds` | `created_at` |
| `manager_notification_config` | `created_at` |
| `pa_notification_settings` | `created_at` |
| `quote_audit_logs` | `created_at` |
| `admin_audit_log` | `created_at` |
| `sicoob_centrais` | `created_at`, `updated_at` |
| `sicoob_temas` | `created_at` |
| `telemetry_events` | `created_at` |
| `sicoob_order_shipments` | `created_at`, `created_by`, `updated_at` |
| `sicoob_approval_policies` | `created_at`, `updated_at` |
| `sicoob_reorder_requests` | `created_at` |
| `sicoob_order_invoices` | `created_at`, `created_by` |
| `sicoob_order_payments` | `created_at`, `created_by`, `updated_at`, `updated_by` |
| `sicoob_order_artwork_versions` | `created_at`, `created_by` |
| `order_consolidation_orders` | `created_at` |
| `sicoob_delivery_destinations` | `created_at` |
| `sicoob_delivery_allocations` | `updated_at` |
| `sicoob_kit_quote_requests` | `created_at` |
| `audit_log` | `created_at` |
| `sicoob_approval_deliveries` | `created_at`, `updated_at` |
| `sicoob_document_registry` | `created_at` |
| `order_duplicate_requests` | `created_at` |
| `sicoob_approval_delegations` | `created_at` |
| `sicoob_quote_reorder_requests` | `created_at` |
| `sicoob_invitations` | `created_at`, `updated_at` |
| `sicoob_invitation_events` | `created_at` |
| `quote_save_idempotency` | `created_at` |
| `catalog_marketing_terms` | `created_at`, `created_by`, `updated_at`, `updated_by` |
| `catalog_product_marketing` | `created_at`, `created_by` |
| `private.quote_price_attestations` | `created_at` |
| `_backup_custom_kits_pinned_20261118` | `updated_at` |
| `cost_centers` | `created_at`, `updated_at` |
| `pa_budget_entries` | `created_at` |
| `pa_budget_allocations` | `created_at` |
| `industry_recommendations` | `created_at`, `updated_at`, `updated_by` |
| `industry_recommendation_products` | `created_at` |
| `pa_budget_adjustments` | `created_at` |
| `espelho_fornecedores` | `created_at`, `updated_at` |
| `espelho_transportadoras` | `created_at`, `updated_at` |
| `espelho_colaboradores` | `created_at`, `updated_at` |
| `monthly_health_reports` | `created_at` |
| `ai_workflows` | `created_at`, `updated_at` |
| `webauthn_challenges` | `created_at` |
| `audit_evidence` | `created_at`, `updated_at` |
| `seller_bitrix_map` | `updated_at`, `updated_by` |
| `sicoob_order_incidents` | `created_at`, `updated_at` |
| `sicoob_order_incident_events` | `created_at` |
| `sicoob_campaigns` | `created_at`, `created_by`, `updated_at` |
| `sicoob_order_item_destinations` | `created_at`, `created_by`, `updated_at` |
| `sicoob_order_comments` | `created_at`, `updated_at` |
| `admin_audit_log_default` | `created_at` |
| `admin_audit_log_y2024` | `created_at` |
| `admin_audit_log_y2025` | `created_at` |
| `admin_audit_log_y2026_m01` | `created_at` |
| `admin_audit_log_y2026_m02` | `created_at` |
| `admin_audit_log_y2026_m03` | `created_at` |
| `admin_audit_log_y2026_m04` | `created_at` |
| `admin_audit_log_y2026_m05` | `created_at` |
| `admin_audit_log_y2026_m06` | `created_at` |
| `admin_audit_log_y2026_m07` | `created_at` |
| `admin_audit_log_y2026_m08` | `created_at` |
| `admin_audit_log_y2026_m09` | `created_at` |
| `admin_audit_log_y2026_m10` | `created_at` |
| `admin_audit_log_y2026_m11` | `created_at` |
| `admin_audit_log_y2026_m12` | `created_at` |
| `admin_audit_log_y2027_m01` | `created_at` |
| `admin_audit_log_y2027_m02` | `created_at` |
| `admin_audit_log_y2027_m03` | `created_at` |
| `telemetry_query_performance` | `created_at` |

## Dados pessoais / sensíveis (LGPD — cuidado em logs, exports, prompts de IA)

| Tabela | Coluna |
|---|---|
| `profiles` | `email` |
| `profiles` | `phone` |
| `bitrix_clients` | `email` |
| `bitrix_clients` | `phone` |
| `bitrix_clients` | `address` |
| `password_reset_requests` | `email` |
| `user_allowed_ips` | `ip_address` |
| `login_attempts` | `email` |
| `login_attempts` | `ip_address` |
| `user_known_devices` | `ip_address` |
| `device_login_notifications` | `ip_address` |
| `companies` | `cnpj` |
| `companies` | `cep` |
| `companies` | `logradouro` |
| `contact_emails` | `email` |
| `company_addresses` | `cep` |
| `company_addresses` | `logradouro` |
| `ip_whitelist` | `ip_address` |
| `access_blocked_log` | `email` |
| `access_blocked_log` | `ip_address` |
| `bot_detection_log` | `ip_address` |
| `ip_access_control` | `ip_address` |
| `public_token_failures` | `ip_address` |
| `step_up_challenges` | `ip_address` |
| `step_up_audit_log` | `ip_address` |
| `mcp_access_violations` | `ip_address` |
| `rls_denial_log` | `ip_address` |
| `e2e_cleanup_audit` | `email` |
| `cooperativas` | `cnpj` |
| `cooperativas` | `email` |
| `cooperativas` | `phone` |
| `cooperativas` | `address` |
| `postos_atendimento` | `endereco` |
| `singulares` | `address` |
| `singulares` | `phone` |
| `singulares` | `email` |
| `cooperativas_parceiras` | `phone` |
| `newsletter_subscribers` | `email` |
| `pontos_atendimento` | `address` |
| `sicoob_manager_audit` | `ip_address` |
| `quote_audit_logs` | `ip_address` |
| `admin_audit_log` | `ip_address` |
| `audit_log` | `ip_address` |
| `sicoob_invitations` | `email` |
| `espelho_fornecedores` | `cnpj` |
| `espelho_transportadoras` | `cnpj` |
| `seller_bitrix_map` | `email` |
| `admin_audit_log_default` | `ip_address` |
| `admin_audit_log_y2024` | `ip_address` |
| `admin_audit_log_y2025` | `ip_address` |
| `admin_audit_log_y2026_m01` | `ip_address` |
| `admin_audit_log_y2026_m02` | `ip_address` |
| `admin_audit_log_y2026_m03` | `ip_address` |
| `admin_audit_log_y2026_m04` | `ip_address` |
| `admin_audit_log_y2026_m05` | `ip_address` |
| `admin_audit_log_y2026_m06` | `ip_address` |
| `admin_audit_log_y2026_m07` | `ip_address` |
| `admin_audit_log_y2026_m08` | `ip_address` |
| `admin_audit_log_y2026_m09` | `ip_address` |
| `admin_audit_log_y2026_m10` | `ip_address` |
| `admin_audit_log_y2026_m11` | `ip_address` |
| `admin_audit_log_y2026_m12` | `ip_address` |
| `admin_audit_log_y2027_m01` | `ip_address` |
| `admin_audit_log_y2027_m02` | `ip_address` |
| `admin_audit_log_y2027_m03` | `ip_address` |
| `v_full_scope_grants` | `ip_address` |

## Colunas de dinheiro (tipo importa: numeric ✅ / float ❌)

| Tabela | Coluna | Tipo |
|---|---|---|
| `webhook_configs` | `total_calls` | `integer` |
| `bitrix_clients` | `total_spent` | `numeric(12,2)` |
| `quotes` | `subtotal` | `numeric` |
| `quotes` | `discount_percent` | `numeric` |
| `quotes` | `discount_amount` | `numeric` |
| `quotes` | `total` | `numeric` |
| `quotes` | `shipping_type` | `text` |
| `quotes` | `shipping_cost` | `numeric` |
| `quotes` | `total_cost` | `numeric` |
| `quotes` | `taxes_included` | `text[]` |
| `quotes` | `taxes_pending` | `text[]` |
| `quotes` | `tax_note` | `text` |
| `quote_items` | `subtotal` | `numeric` |
| `quote_items` | `price_confirmed_at` | `timestamp` |
| `quote_items` | `price_changed` | `boolean` |
| `quote_item_personalizations` | `total_cost` | `numeric` |
| `personalization_sizes` | `price_modifier` | `NUMERIC(5,2)` |
| `seller_gamification` | `total_activities` | `INTEGER` |
| `orders` | `subtotal` | `numeric` |
| `orders` | `discount_amount` | `numeric` |
| `orders` | `shipping_cost` | `numeric` |
| `orders` | `total` | `numeric` |
| `orders` | `shipping_type` | `text` |
| `orders` | `shipping_carrier` | `text` |
| `orders` | `shipping_delivery_forecast` | `timestamp` |
| `sync_jobs` | `total` | `INTEGER` |
| `companies` | `total_pedidos` | `INTEGER` |
| `companies` | `total_gasto` | `NUMERIC` |
| `quote_templates` | `discount_percent` | `numeric` |
| `quote_templates` | `discount_amount` | `numeric` |
| `custom_kits` | `total_price` | `numeric` |
| `ai_usage_logs` | `total_tokens` | `integer` |
| `collection_items` | `price_at_save` | `numeric` |
| `kit_variants` | `total_price` | `numeric` |
| `kit_templates` | `total_price` | `numeric` |
| `outbound_webhooks` | `total_success` | `integer` |
| `outbound_webhooks` | `total_failure` | `integer` |
| `inbound_webhook_endpoints` | `total_received` | `integer` |
| `inbound_webhook_endpoints` | `total_invalid` | `integer` |
| `favorite_items` | `price_at_save` | `numeric(12,2)` |
| `favorite_items_trash` | `price_at_save` | `numeric(12,2)` |
| `collection_items_trash` | `price_at_save` | `numeric` |
| `price_history` | `price` | `numeric(12,2)` |
| `role_migration_batches` | `total_items` | `integer` |
| `ownership_audit_reports` | `total_tables_scanned` | `integer` |
| `ownership_audit_reports` | `total_issues_found` | `integer` |
| `e2e_cleanup_audit` | `total_deleted` | `integer` |
| `sicoob_orders` | `total_amount` | `numeric(12,2)` |
| `sicoob_orders` | `discount_amount` | `numeric(14,2)` |
| `sicoob_orders` | `shipping_amount` | `numeric(14,2)` |
| `sicoob_order_items` | `total_price` | `numeric(12,2)` |
| `sicoob_approval_requests` | `amount_at_request` | `numeric(15,2)` |
| `sicoob_performance_reports` | `total_time_ms` | `numeric` |
| `order_invoices` | `amount` | `numeric(14,2)` |
| `order_payments` | `amount` | `numeric(14,2)` |
| `order_consolidations` | `total_value` | `numeric(12,2)` |
| `export_jobs` | `total_count` | `integer` |
| `coupons` | `discount_type` | `text` |
| `coupons` | `discount_value` | `numeric` |
| `order_approval_history` | `subtotal_at_time` | `numeric(12,2)` |
| `sicoob_order_invoices` | `amount` | `numeric(14,2)` |
| `sicoob_order_payments` | `amount` | `numeric(14,2)` |
| `sicoob_order_artwork_versions` | `feedback` | `text` |
| `pa_budget_entries` | `valor` | `numeric(14,2)` |
| `pa_budget_allocations` | `valor` | `numeric(14,2)` |
| `industry_recommendation_products` | `price_from` | `numeric(12,2)` |
| `industry_recommendation_products` | `price_to` | `numeric(12,2)` |
| `pa_budget_adjustments` | `valor_anterior` | `numeric(14,2)` |
| `pa_budget_adjustments` | `valor_novo` | `numeric(14,2)` |
| `coupon_redemptions` | `discount_amount` | `numeric(14,2)` |
| `sicoob_order_settlement_audit` | `total_amount` | `number` |
| `sicoob_order_settlement_audit` | `valor_faturado` | `number` |
| `sicoob_order_settlement_audit` | `valor_pago` | `number` |
| `sicoob_order_settlement_audit` | `valor_pendente` | `number` |
