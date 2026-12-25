#!/usr/bin/env node
/**
 * Aplica somente migrations explicitamente autorizadas no banco de construção.
 * O projeto possui um backlog histórico fora do ledger; por isso este comando
 * jamais descobre ou aplica automaticamente outros arquivos locais.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { pathToFileURL } from "node:url";
import process from "node:process";
import { normalizedSql } from "./check-migration-ledger-drift.mjs";
import { createSupabaseSqlClient } from "./supabase-sql-client.mjs";

const ROOT = process.cwd();
const PROJECT_REF = "cfmzkthhgliqelozlmwu";
const LEDGER_HASH_MARKER = /^sha256:([a-f0-9]{64}); executor:allowlisted-management-api$/;
const TARGETS = [
  {
    file: "supabase/migrations/20260827102000_guardrails_integration_secrets_mv_benchmark.sql",
    sha256: "ab113721356c5a643e72fd222410a1586b612406ac0b206a07984dcaaa6b000f",
  },
  {
    file: "supabase/migrations/20260928140600_rls_deny_all_internal_tables.sql",
    sha256: "00a3379cc3a0a5942c193b55e9e98a5d29bb70ec9bfd8b085a6b6461dddcedf3",
  },
  {
    file: "supabase/migrations/20260928162048_quote_save_idempotency.sql",
    sha256: "37944cf181bebbe5fe934b3409cf16d7a83883fc6c1a43e79beca9881c64f78b",
  },
  {
    file: "supabase/migrations/20260928173500_harden_quote_save_idempotency.sql",
    sha256: "b22de15e17e3b90f436a0ea4b55af36cd43303f821f81d55f3e8414df8155e66",
  },
  {
    file: "supabase/migrations/20260928182000_idempotent_quote_status_notifications.sql",
    sha256: "1bfe27ba7e9fddcfe08ed6fb16e1d0bd056cdff95b60a9a61a8f2548337a1a12",
  },
  {
    file: "supabase/migrations/20261002120000_quote_items_identity_preservation.sql",
    sha256: "91981250b714f3945fe450654eacdc47534f20a696ad62e29507ad5ceb6c9beb",
  },
  {
    file: "supabase/migrations/20261002160000_quote_items_id_format_validation.sql",
    sha256: "08426b1a05f7af3421035408d3d02d72d5a23d9c3261bdb2c9c6af8cb1621d73",
  },
  {
    file: "supabase/migrations/20261007212428_remove_obsolete_admin_audit_crons.sql",
    sha256: "1300c79473d64da3513453d61ab876914bc871e67e0a808a9cece0266b011696",
  },
  {
    file: "supabase/migrations/20261007214000_harden_remaining_function_search_paths.sql",
    sha256: "f2a64d01abbd63c2de231fbba6640742bc5ea69e2a108b88269963a65d289811",
  },
  {
    file: "supabase/migrations/20261007220500_revoke_anon_security_helper_execute.sql",
    sha256: "9f1b97bccc4e58b04c23c81db3858d772b4bec89c1804d84674157bf9a202e15",
  },
  {
    file: "supabase/migrations/20261007223000_consolidate_mcp_api_key_audit_triggers.sql",
    sha256: "34f0808a6652910272d7b6149c27662f539aad60daff8c699fc0427319480ab4",
  },
  {
    file: "supabase/migrations/20261007230000_optimize_foreign_keys_and_duplicate_indexes.sql",
    sha256: "3384be5a4f330beae08085e075932c575043337f956a35355aadc14c146e29c1",
  },
  {
    file: "supabase/migrations/20261007231500_optimize_rls_auth_initplans.sql",
    sha256: "dea4699031202f9585e8f5a719f2aa18902a4a7102c1a5f4d4a679dd69862aae",
  },
  {
    file: "supabase/migrations/20261007233000_consolidate_permissive_rls_policies.sql",
    sha256: "0569dcbf761e9362c99cf54692d1e8ed45d6c7507c928dedb573a48519f1ed07",
  },
  {
    file: "supabase/migrations/20261008010000_fix_plpgsql_lint_failures.sql",
    sha256: "4783e63b4fc12fd2800331278f81863263719d5cd7db235e86daf07c243bb6b8",
  },
  {
    file: "supabase/migrations/20261008023000_fix_profiles_update_rls_recursion.sql",
    sha256: "75cac09536a3d6a6f8c4a9bcd63705bdc3df2ca4429522c3bb50e6757710cbf3",
  },
  {
    file: "supabase/migrations/20261008030000_fix_sicoob_admin_audit_system_actor.sql",
    sha256: "9d0b40769b2098ebe6c3495db62010456a6fbe4dcb0013a17e8c5b2f08547b4b",
  },
  {
    file: "supabase/migrations/20261008043000_fix_anon_rls_and_semantic_ranking.sql",
    sha256: "cd03ea4e602b78c56053bfe2af3817658a6d45dca03f8fa0cb52250177cda030",
  },
  {
    file: "supabase/migrations/20261008123000_fix_favorite_items_upsert_conflict.sql",
    sha256: "79496a33511eb0fcba9704b41ec97b33622e4b1afaebab6124767f1cd84b2ee6",
  },
  {
    file: "supabase/migrations/20261013115605_harden_sicoob_budget_authority.sql",
    sha256: "0d19bd952c97dd5482f9e4dc4c8656812a868845a2957f07464f406af257053b",
  },
  {
    file: "supabase/migrations/20261013120512_fix_quote_governance_writers_and_freeze_content.sql",
    sha256: "4bc1b931436c5ee412f07d45878a22912f4f79e80136129f75924d9641507e3f",
  },
  {
    file: "supabase/migrations/20261013123000_preserve_atomic_quote_save_under_governance.sql",
    sha256: "0d41715a7eb8e77ff4406ce640647bc2687ab8ca3e2e6d0468e72ca1a8c0f3d0",
  },
  {
    file: "supabase/migrations/20261013150000_catalog_marketing_taxonomy.sql",
    sha256: "5aa4ea56e3a72c0be06d0942a679b075b0d46229fff1f172e1fac8fbf2ba7306",
  },
  {
    file: "supabase/migrations/20261014113000_raise_postgrest_schema_cache_timeout.sql",
    sha256: "a36ad6e9c5fee9a910453dbf1c6fb0729c6126cfef10570a4c08b8af50bd53b3",
  },
  {
    file: "supabase/migrations/20261014121500_separate_postgrest_cache_and_request_timeouts.sql",
    sha256: "5f12ed1add8ca141b9a6568951571439c13c765817d85910dba21d2524d1a289",
  },
  {
    file: "supabase/migrations/20261014124500_canonicalize_quote_insert_timestamps.sql",
    sha256: "5a6aa6ee442f351ea470d5eb6d1652077764f5716848e75bd33820f0e57c06e4",
  },
  {
    file: "supabase/migrations/20261014151000_harden_catalog_marketing_authorship.sql",
    sha256: "f34673b492a9d222c955bed53d396121473fdbd1a32dba2e3fde3f3041f96803",
  },
  {
      file: "supabase/migrations/20261015102000_fix_pg_net_recycled_request_ids.sql",
      sha256: "ef148dedbf709e27899d16c2e1bf3a1f67803d314f582d84bc332b2d001b668b",
    },
  {
    file: "supabase/migrations/20261127150000_approval_worker_health_ignores_empty_timeouts.sql",
    sha256: "dec81f57fe2e8613e91eb3ca3c7823013d1ae8c49c1ee29c5a1f4252919694ad",
  },
  {
    file: "supabase/migrations/20261127190000_prune_cron_job_run_details.sql",
    sha256: "172e2ae3d128b70f90ca9f597a92e503023092c190fce60414cf42fbe3e95392",
  },
  {
    file: "supabase/migrations/20261127153000_fix_approval_dispatch_response_skew.sql",
    sha256: "6082565e4a220576a0287cb4d972634d9a9e298d0dcfd64a5f03bd9d0e823332",
  },
    {
    file: "supabase/migrations/20261022120000_add_public_favorites_to_security_definer_allowlist.sql",
    sha256: "87bf1a8d5bb689f202a4ff77968c6f8820cfbfe5fffdff5d9c16c439a611bf54",
  },
  {
    file: "supabase/migrations/20261029200521_harden_singular_quote_notification_recipients.sql",
    sha256: "cd0ad2355bcbb3c07008d4375bb062edccd9495cd7be9e6c895d32d811685ec1",
  },
  {
    file: "supabase/migrations/20261029213000_secure_webhook_dispatcher_callers.sql",
    sha256: "d2afc37781798529ae7549516b5ffa72501f82c532a515e60620c98fe2141824",
  },
  {
    file: "supabase/migrations/20261030210000_require_active_actor_for_quote_status_retry.sql",
    sha256: "a5a52ee6c86b0dd145ce0ca6e5c074ce176e4b6fb42dab6df2fb1484367b1cfe",
  },
  {
    file: "supabase/migrations/20261031041308_restore_pa_budget_buyer_select_scope.sql",
    sha256: "fcabbae5279c4c494c2d24db97a638529ab272bfe94b2636d78991730a02d668",
  },
  {
    file: "supabase/migrations/20261031042808_secure_public_favorite_reactions_access.sql",
    sha256: "19697e5e6df3f80b86195de4574123233b0afa2b64d4688e679011c1bf58be17",
  },
  {
    file: "supabase/migrations/20261031204500_webhook_endpoint_metrics_atomic.sql",
    sha256: "272bc3e6e90786545b1ac76acba95deb4f5664080c45f07070bf3845e868746a",
  },
  {
    file: "supabase/migrations/20261106200300_restrict_proposals_delete_scope.sql",
    sha256: "c9ed6a8c27fc27159601b1fba713a30b03150eeb57a21047cbb40e47dc95cd74",
  },
  {
    file: "supabase/migrations/20261107190600_harden_rpc_acl_and_fk_indexes.sql",
    sha256: "2adae9ab7cbddb74fa439e940ba95d470001091839664f760785a112848afab9",
  },
  {
    file: "supabase/migrations/20261113170000_use_semantic_admin_helper_in_favorite_policies.sql",
    sha256: "3f828b9fac8ec95fa1ad9bfd3280ffec27f96a8525a9b5f86ee4e2f36fd4f55e",
  },
  {
    file: "supabase/migrations/20261117092000_quote_price_attestation_gate.sql",
    sha256: "cf3fb76882ae43f91a44fcac5d70b655c7e6e370988c6bea223af23b73b1b8e5",
  },
  {
    file: "supabase/migrations/20261117183000_ai_quota_count_billed_interrupts.sql",
    sha256: "5e4528b380fa6d48fbe92fad8c8b68282337c2012c1202c871726ff6208a400b",
  },
  {
    file: "supabase/migrations/20261118130000_harden_storage_and_public_favorites_acl.sql",
    sha256: "46ff18f7c50bdeaa409fe4cd5d174e704653a8e5bf38dc73fc742bd2ff5ff27a",
  },
  {
    file: "supabase/migrations/20261118130100_enable_scoped_business_realtime.sql",
    sha256: "26581f4fe2c90e3e235890e26b1044304c6cdbbed4c5989e50479a07115278fe",
  },
  {
    file: "supabase/migrations/20261118130200_restore_view_invoker_and_notification_scope.sql",
    sha256: "1fc13b57d3501098ebc7e2da997082a684ffd9f9ec1000dbbb1f678247f2cda9",
  },
  {
    file: "supabase/migrations/20261118130300_harden_access_blocked_log_and_marketing_view_acl.sql",
    sha256: "d14956454248e92ef91b2e1765efbcdc41b9893969bc3be06a1c754ff121c418",
  },
  {
    file: "supabase/migrations/20261118130400_pin_custom_kit_atomically.sql",
    sha256: "5a5700002f293cb72f31c5db7c4892c48cb5667cc61d99ea133e1b99b5d758cc",
  },
  {
    file: "supabase/migrations/20261118130500_block_permissive_allow_all_policies.sql",
    sha256: "4f8d707931e376bf4363e13a2f9e93d04a4d3e1f9ca25331557ff21b254024fe",
  },
  {
    file: "supabase/migrations/20261118130600_redact_public_quote_approval_costs.sql",
    sha256: "a0a9c15ae4b985317d16b4b63fff27a31ba40945dcba30ef7abd919d49477e06",
  },
  {
    file: "supabase/migrations/20261118130700_bind_sicoob_scan_evidence_hash.sql",
    sha256: "596d96db114514037ca2c85724a19224da92341c3508c841151c9f0be3d725fd",
  },
  {
    file: "supabase/migrations/20261118150000_fix_connections_auto_test_interval_hourly.sql",
    sha256: "5dd6f2a121b197070166d84a602083ca67492f16f1e1270449534a9155604f89",
  },
  {
    file: "supabase/migrations/20261119140000_fix_compliance_rls_scan.sql",
    sha256: "52b28236e2bd1ced6c1374084eeb893c926a832db0b40df74d4bca674c56dfa6",
  },
  {
    file: "supabase/migrations/20261122120000_pa_budget_full_lifecycle.sql",
    sha256: "a95d26fb0db627f43d85db598519b9a3ea31676e0d7a7b7ef7fe9072447141d8",
  },
  {
    file: "supabase/migrations/20261123090000_notify_singular_quote_decision.sql",
    sha256: "98f4eaea6b752b716fcea73cb044fef2c0a6bc1c033c4ec352db6dce72e041ac",
  },
  {
    file: "supabase/migrations/20261124142500_revoke_execute_pa_budget_triggers.sql",
    sha256: "c635314adbcdde04f8c269b105cbe558ec6c1a00698b1af38559a854e23b20b8",
  },
  {
    file: "supabase/migrations/20261125100000_notification_functions_contract.sql",
    sha256: "5975cf023451f3f9d843a04e5ff323ac1f4506517dd42ee0d08f8b20fe17f0f4",
  },
  {
    file: "supabase/migrations/20261125133000_harden_push_subscriptions_initplan.sql",
    sha256: "df5e5bbafe2a0857fa99e95819fcf73e76b2f5215f8e1eb4960486a8f72501e2",
  },
  {
    file: "supabase/migrations/20261125193000_revoke_execute_legacy_notification_helpers.sql",
    sha256: "db796e80a4dd50ec30eb997a933bf1e048e1895cb2a3ec9ed18607fb6e964110",
  },
  {
    file: "supabase/migrations/20261125230000_wrap_auth_calls_in_public_policies.sql",
    sha256: "7b3994348fcf23f474975f2200cd0d5dff508a82e264704d2aeeb7c2c784da0d",
  },
  {
    file: "supabase/migrations/20261122180000_schedule_scheduled_reports_worker.sql",
    sha256: "d2b173855200f8375ae392ba73ed813d708aa6cd4738263ae6d367389bb2efb9",
  },
  {
    file: "supabase/migrations/20261122210000_allow_worker_deactivate_revoked_report.sql",
    sha256: "f674e21c89f7647e66e8073ed3fa28a4e4c4d3e6a7c77beea407ecc304f8bdfa",
  },
  {
    file: "supabase/migrations/20261126120000_sicoob_order_sla_lifecycle.sql",
    sha256: "54c62905da5d70afd55f11a4f7f26e9efa4e6f8a295b81bfb57248e875a1fc78",
  },
  {
    file: "supabase/migrations/20261126121000_limit_increase_decision.sql",
    sha256: "a4493155b74e7ecdab880802ec4ec9a7ddab3463aafffb350c4e4874cc458cdd",
  },
  {
    file: "supabase/migrations/20261126130000_fix_sicoob_budget_audit_consuming_statuses.sql",
    sha256: "ce0030238e7b43af27b1294a9dbf3756582987ac48d686ec90ce020867b0d609",
  },
  {
    file: "supabase/migrations/20261126140000_grant_admin_write_sicoob_centrais.sql",
    sha256: "0f6f589019a0b25b06d7d7e2d2f2f3ae3af4061504e8c926591ab85959c81e2c",
  },
  {
    file: "supabase/migrations/20261126160000_sicoob_escopo_gerente_papeis_reais.sql",
    sha256: "e112b7134112a6426d65e4a7cd1a76c9e4608b0032af98bb1ef58d05545e715a",
  },
  {
    file: "supabase/migrations/20261126170000_cooperativa_budget_ceiling.sql",
    sha256: "5a4caca1573641739212a8024eeb3f40ecd898b81c07e6b249ade2cf5066b0af",
  },
  {
    file: "supabase/migrations/20261127120000_limit_increase_requests_escopo_por_pa.sql",
    sha256: "705624daf4195c21391d63cb3aa02acb19782f8b3ec68adfb53e520509a1508b",
  },
  {
    file: "supabase/migrations/20261127223000_cleanup_old_notifications_drop_before_create.sql",
    sha256: "9202328384d55c3bc71566db236159a239252bbce9019d53a17c38335d9e1f73",
  },
  {
    file: "supabase/migrations/20261129120000_push_real_para_notificacoes_de_negocio.sql",
    sha256: "b04192a43002b19c64abbb3f479edc9730f5e5151b75cdcbf5dc71ea8bcee15c",
  },
  {
    file: "supabase/migrations/20261130120000_adm40_industry_trend_window.sql",
    sha256: "254ceb6ab2909c2fcbe98134e91d09b80bb4bbe4f6d49452f3eb996954a2b2aa",
  },
  {
    file: "supabase/migrations/20261130130000_adm39_industry_recommendations.sql",
    sha256: "87ade78ea96ccad685acb45e3271b5924c70e2818b5d4df0f6b5ac48180edc1d",
  },
  {
    file: "supabase/migrations/20261130130500_adm39_policies_em_subconsulta_c44.sql",
    sha256: "6b5fcefa08753c0176d96d65ee5a8c4a9da435037a95b5c57f4ea28cf54ffa9c",
  },
  {
    file: "supabase/migrations/20261130140000_fe013_avatar_proprio.sql",
    sha256: "9867470906c3adfe271c70583d006bd351f96d64df657cbf08314f98e0c2c695",
  },
  {
    file: "supabase/migrations/20261130210000_dispatch_notification_queue.sql",
    sha256: "b0101789d2d8ccd4c8280a67c97afb7b1a565ddd9eb72e1f78c911c1375ef911",
  },
  {
    file: "supabase/migrations/20261201091000_seed_feature_flags.sql",
    sha256: "57a1edf685ccd7746aab780a9df1070673fcd624fc3f522dacdd3198bd30b129",
  },
  {
    file: "supabase/migrations/20261201125000_remover_credenciais_do_realtime.sql",
    sha256: "23db7107e966a8e3143e336ee3e2ecff86bd3b078eebb614cb6852c75310922d",
  },
  {
    file: "supabase/migrations/20261201126000_revogar_leitura_do_valor_do_segredo.sql",
    sha256: "5f7b73627f162fe132cee95b365b5d455620b74bed9267bdda183ced8174a4fd",
  },
  {
    file: "supabase/migrations/20261201210000_revogar_public_do_get_industry_top_products.sql",
    sha256: "92c25595ebd66fc8d4b73487be99040e4d14cecaa7e432385b3b46713ab56d56",
  },
  {
    file: "supabase/migrations/20261201220000_agenda_watchers_de_preco.sql",
    sha256: "6d8187fe6545f2df07ba54f1d8a097e01fa72b8da1a1a9809e0ef5c85f02030b",
  },
  {
    file: "supabase/migrations/20261201230000_pin_search_path_helpers_notificacao.sql",
    sha256: "7e3e739fa0d07a3f76566f21b249596fb9154feaf20e3d5a48372005b544d01c",
  },
  {
    file: "supabase/migrations/20261201234000_fecha_bucket_personalizacao_secundario.sql",
    sha256: "182309add69d09a3c84e5f4ce8c41f1dbb6d8f87f59ac179598f8e7aad424923",
  },
  {
    file: "supabase/migrations/20261202010000_fecha_bucket_qa_evidences.sql",
    sha256: "f66735664495fe6509fe6cae3c43ab5fd19d266d987272413ecd9bb4cafa3147",
  },
  {
    // Renomeada de 20261201230000 para 20261202013000: aquele numero de versao
    // ja foi ocupado em producao por pin_search_path_helpers_notificacao, e o
    // aplicador pula a versao que ja esta no ledger — os dois jobs de pg_cron
    // nunca seriam criados, em silencio.
    file: "supabase/migrations/20261202013000_agenda_followup_e_auditoria_de_dono.sql",
    sha256: "9921e9f141a538a3113a9a6a106777bc24bf352b84e12d4e7a69a041e1fdf826",
  },
  {
    file: "supabase/migrations/20261202020000_lastro_do_atestado_de_preco.sql",
    sha256: "e772bda292407aa15ae4f4167a6070fb889220b3382ec90b6239d6d6a3b47125",
  },
  {
    file: "supabase/migrations/20261202130000_quebra_laco_notificacao_na_raiz.sql",
    sha256: "f5eaba1092acdd0defec35b06285c984b339930bb38adf568f9325abf44b5bdd",
  },
  {
    file: "supabase/migrations/20261202143000_retencao_de_alerta_em_workspace_notifications.sql",
    sha256: "981a3745c1683d0db5848320b6ee017a638640b0abd0e91bf7e8dcbd6a226cc2",
  },
  {
    file: "supabase/migrations/20261207390000_sic021_verba_pa_trilha_por_trigger.sql",
    sha256: "f375caaaa5655072f1550167667375f4357647edd6ec1a994f04ba91815c4319",
  },
  {
    file: "supabase/migrations/20261207400000_alcada_superior_sem_ramo_aberto_a_todos.sql",
    sha256: "5438fe898657bf72e316fb010512e66d80cd3ffdbbee06b27f8c7e0863f5f79b",
  },
  {
    file: "supabase/migrations/20261203010000_espelho_de_cadastros_externos.sql",
    sha256: "a9379fc391a7bc10e592034f33eabcb49d77451d7a85a6517bf92943299d9a39",
  },
  {
    file: "supabase/migrations/20261204142300_verificacao_acesso_por_ip_no_servidor.sql",
    sha256: "b5d2fa44eb382c623baad5408397eacdc56b5b4f0bfb1957d5ef7dd062bee614",
  },
  {
    file: "supabase/migrations/20261207380000_adm35_lembrete_sazonal_client_id_text.sql",
    sha256: "2ed46f30ededccf9480b35825c57ccf1269475b08079be9aaf95b13f4d8509f8",
  },
  {
    file: "supabase/migrations/20261205100000_provision_webhook_dispatcher_secret.sql",
    sha256: "6fd479ae2ff68ee7d47de19247b235409294c2bddb32da134a8bde676171f1f9",
  },
  {
    file: "supabase/migrations/20261206000100_desativar_ausentes_espelho_rpc.sql",
    sha256: "0b2309376190507d947057f3625d4890a060043e336cf4ab23dc34356cd77e68",
  },
  {
    file: "supabase/migrations/20261207360000_doc34_relatorio_mensal_republicado_sem_typo.sql",
    sha256: "46a5a2bf03c48959c2b592b39760d7c0f74962f2dcdaf58591cc4d1e284d0319",
  },
  {
    file: "supabase/migrations/20261204120000_agenda_monitor_de_erros.sql",
    sha256: "577792189bc54919cfd0d0635104acc5402e75ea8d6da94c4ab62760e39eabfe",
  },
  {
    file: "supabase/migrations/20261205180000_sic026_alcada_do_pa_na_transicao_do_orcamento.sql",
    sha256: "71b043d0f9f480c8435f66dd6ad5cdc411748b8278b073e3fa7f48a34003ef33",
  },
  {
    file: "supabase/migrations/20261206233000_agenda_monitor_de_erros.sql",
    sha256: "8aca839ea4fcf89a1423c27fba5372591c3d7e70a4326550234df54b9c849c58",
  },
  {
    file: "supabase/migrations/20261207010000_workflows_ia_persistidos.sql",
    sha256: "96440f901a7435852aa644e98a4f5b02f05394cc0c616e0a0d8c98fd72fe79c2",
  },
  {
    file: "supabase/migrations/20261207120000_cupom_resgate_atomico.sql",
    sha256: "c14e10f950d9274df355a3444368e7e446f02f935aa016104bb590cb17f448e8",
  },
  {
    file: "supabase/migrations/20261207410000_fila_notificacoes_retry_vira_failed.sql",
    sha256: "5cc6ff827750e6c1152231c19069beae8602a9dff5ffdfa25ac9d726781a63a3",
  },
  {
    file: "supabase/migrations/20261207160000_passkeys_webauthn.sql",
    sha256: "67c3bdd42a2b5060177b9d6bd55c61a7edcec59944de074e4fad240319a3a9c4",
  },
  {
    file: "supabase/migrations/20261207170000_digest_notificacoes_produtor.sql",
    sha256: "db133222fe3520cf773a474f3aec29257a3c9281d6bf55679c5ee518a2455475",
  },
  {
    file: "supabase/migrations/20261207420000_fe092_teto_alcada_superior_com_virgula.sql",
    sha256: "09c60db81424dcba327c95a0d04bf903eb513e8cb294c2bf6fd7f8fcac22c92c",
  },
  {
    file: "supabase/migrations/20261207240000_edg10_agenda_sync_full_bitrix.sql",
    sha256: "a0b43ac37325531e256ddf9ad5f92909d56418f18fa649fa2c0ba597832786f4",
  },
  {
    file: "supabase/migrations/20261207250000_plax02_evidencias_de_auditoria.sql",
    sha256: "cf510d9e19ddc1a825abd8ba1eb926cc28cdf88599bbcfb9fca775c309eddf67",
  },
  {
    file: "supabase/migrations/20261207260000_edg45_monitor_de_disponibilidade.sql",
    sha256: "305b15be009d458dda580ae21bae725320ba494657072816728d8239177f40d8",
  },
  {
    file: "supabase/migrations/20261207320000_sic021_verba_pa_sem_autoalteracao.sql",
    sha256: "35f8fcd83e92d87595ab2594dcdfa9a2e3e889189f8b8c1f595ca5cd94d2a81e",
  },
  {
    file: "supabase/migrations/20261207330000_extaud1003_mfa_em_papeis_e_credenciais.sql",
    sha256: "c465887808240ab5eb759a3bc71c5427021a771a74d3fe287b83bb49a2102fcc",
  },
  {
    file: "supabase/migrations/20261207340000_db35_revoga_anon_check_webhook_delivery_health.sql",
    sha256: "d1b9a6b56883653f4ecc4ce6b8cb49bc37be863f5a5774f0f5d1ea48bf6850b1",
  },
  {
    file: "supabase/migrations/20261207440000_adm29_executor_da_fila_acl_do_enqueue.sql",
    sha256: "b5df2ef4c8e36e41979aa94d5fb97a117fad50b3d89ae4dc9751830a56c9b111",
  },
  {
    file: "supabase/migrations/20261203030000_db20_performance_report_real_explain.sql",
    sha256: "8c604e9eae859905ffde5a6344f46121b8d319f1daeae94a430a954ab2e37b9e",
  },
  {
    file: "supabase/migrations/20261203040000_plb10_tributos_declarados_na_proposta.sql",
    sha256: "4465e0a15aa8236c0f625cfde27e5ba9114ee45c889bfe4adaf31269be968e9a",
  },
  {
    file: "supabase/migrations/20261204143000_coerencia_de_custos_da_personalizacao.sql",
    sha256: "587bcc6edeca2947badea9793a04b4304151c4420e99995440a3bc93d17b809c",
  },
  {
    file: "supabase/migrations/20261205110000_sicoob_artwork_through_quarantine.sql",
    sha256: "84238a0b359d668ef8da08717868ffd3a6aba64d6db556ce36e360d2b3ee400b",
  },
  {
    file: "supabase/migrations/20261207180000_desativar_export_queue_v3.sql",
    sha256: "a6eda41efd53cc38471f3d1a4973602bf55ccfab24924e86bc28c5562c67c14b",
  },
  {
    file: "supabase/migrations/20261207200000_desativar_seed_qa_ficticio_db33.sql",
    sha256: "b9fb54766f32ae185c904a58cb7ce33f391af363972007d38433148d9222b8b1",
  },
  {
    file: "supabase/migrations/20261207220000_calcular_status_saude_seguranca_db28.sql",
    sha256: "a0c920e04fad9c35e3cc14203aff4d39110422f826a80d773ec280a3b7ee2a62",
  },
  {
    file: "supabase/migrations/20261207280000_qa63_alerta_de_webhooks.sql",
    sha256: "32677ef5b482f32c9bec94f959406b058348bd37a5546f3bde7737ccc33df745",
  },
  {
    file: "supabase/migrations/20261216230000_plc35_alertas_operacionais.sql",
    sha256: "564dde410df8c3283c420a8de64859819a2dcd85ca00aa3f641e85495fb8ea10",
  },
  {
    file: "supabase/migrations/20261207430000_extaud1001_trigger_cobre_discount_amount.sql",
    sha256: "3da21a7d512978e6965d0a3ab0b6a63ba63bb5cb00e13ee9a752d83508181215",
  },
  {
    file: "supabase/migrations/20261207370000_db32_hardening_sem_regredir_notificacao.sql",
    sha256: "e0005d0dc3860461d538455e68796467d8ed1f5313a7e24726f6ba0f807858e0",
  },
  {
    file: "supabase/migrations/20261207450000_sic046_desdobrar_consolidacao_redesenhada.sql",
    sha256: "124ff443a5917f3566ce7ab021d666aeac64eb3f98091d201f2482525184af72",
  },
  {
    file: "supabase/migrations/20261207460000_rls_initplan_das_policies_do_lote.sql",
    sha256: "e72d60408ca5e7d972081eeb2cee72d4d69745e6ba483594da73ec6bbcda4587",
  },
  {
    file: "supabase/migrations/20261209100000_test_suites_runs_registro_e_leitura_restrita.sql",
    sha256: "6a6442390762e58769f67ae322027763816d8f905037d854d891ae17caf9eab1",
  },
  {
    file: "supabase/migrations/20261209110000_qa_block_monitor_runs.sql",
    sha256: "502a0f12f652c960a4b39be64df41649ee1b7b8e5bd1ff6bf3c01c4bbc9ef21d",
  },
  {
    file: "supabase/migrations/20261209120000_qa_block_monitor_runs_initplan.sql",
    sha256: "30ff0ca583cdb7179166069043e16007e712459f50d2936aa4bbb18a9a1b5cdf",
  },
  {
    file: "supabase/migrations/20261209140000_hub_notificacoes_canais_e_modelos.sql",
    sha256: "54d8b3f4056555a6dfc0222bc4832afcda1c98c9f209e51d4476f6dfdcbc8136",
  },
  {
    file: "supabase/migrations/20261209150000_webhook_configs_destinos_de_notificacao.sql",
    sha256: "662da93edccbab704f413e8f54e265eef4f31031efe82e37beb58b353b99e23f",
  },
  {
    file: "supabase/migrations/20261209160000_component_media_capa_unica_e_indices.sql",
    sha256: "a5569906a4472d66dfdc00751b1eb1f60ca686b74cd1a24ecc6a9b9e08f0cc27",
  },
  {
    file: "supabase/migrations/20261209220000_reconciliacao_estrutura_legada_policy_sem_funcao.sql",
    sha256: "d9692502a4cd9ad753adbad2c893bb46853d697b74d9bc9a52d740091f4718a7",
  },
  {
    file: "supabase/migrations/20261209180000_seller_bitrix_map_vinculo_vendedor_crm.sql",
    sha256: "2b0bf3ff80edec1b7f0f84b94af889b1b812eb5ab0a001223403a38b6d36d10d",
  },
  {
    file: "supabase/migrations/20261209133000_edg29_observacao_na_aprovacao_publica.sql",
    sha256: "5c5a0eb158ccf291e4f172badc24850759d0cce99023b31d497468df3bf955f1",
  },
  {
    file: "supabase/migrations/20261209230000_redeem_coupon_revoga_execute_de_public.sql",
    sha256: "241a7672f3a8715f0c9bb5fd7d96b181f4d33949b81f9a27d8059c2f417dac45",
  },
  {
    file: "supabase/migrations/20261209240000_webauthn_challenges_rls.sql",
    sha256: "c057b1263635336512c361563d57dbbf51066d7b59288be4cafbc34d32729e2f",
  },
  {
    file: "supabase/migrations/20261209250000_revoke_execute_em_funcoes_de_trigger.sql",
    sha256: "3e92f2503b31fab3033de3ff8c73600247bb9dd76f897cc622e4d4605ffda283",
  },
  {
    file: "supabase/migrations/20261209260000_expurgo_cache_insights_ia.sql",
    sha256: "22599e4259000186e9d5726ba5046584f3b4193b17e2392f46139fc2a29f4dbd",
  },
  {
    file: "supabase/migrations/20261209280000_plb09_seed_tabela_frete_configuravel.sql",
    sha256: "051bcd9cb16c38f3958d75608e137ce4f5dd2542dd574b12c220c53e2147c809",
  },
  {
    file: "supabase/migrations/20261209290000_plb09_freight_table_leitura_cooperado.sql",
    sha256: "36e153aef0d617830e131402c33197b90ffb99780af7eff220d9f28e316f6825",
  },
  {
    file: "supabase/migrations/20261210120000_plb27_ocorrencias_de_pedido.sql",
    sha256: "0e04b9ab6dc33651862e95a78cec90e6593dc011b6e87b34d25c6a131c69e0e7",
  },
  {
    file: "supabase/migrations/20261211080000_plb13_campanha_institucional.sql",
    sha256: "f3115bea04a6e5cc6f2252a524ac4b8b94dee8e9e69884faf3ad8192ef1a6dcf",
  },
  {
    file: "supabase/migrations/20261211130000_plb23_distribuicao_manual_destino.sql",
    sha256: "ced03647dfc724908760f29222a32f8b606a245efe0bf74b03e0e93ecd8695cf",
  },
  {
    file: "supabase/migrations/20261212200000_plb40_sicoob_order_comments.sql",
    sha256: "3e262f8e25fa370486d848e08074f960927d15550d7305ef00f33cbab8b22934",
  },
  {
    file: "supabase/migrations/20261212170000_doc05_bloqueio_emissao_token_por_ip.sql",
    sha256: "efa00ec61c6d8dcbec3061b1547ee353a988329e2d91080ff182063677271c8f",
  },
  {
    file: "supabase/migrations/20261212230000_plb18_art_item_version_approval.sql",
    sha256: "e0e288eeed8e231a89dfa8a2ee9b94f830f9784102c8d24c32007430798cb0f6",
  },
  {
    file: "supabase/migrations/20261219020000_plb13_campanha_volta_ao_salvamento_atomico.sql",
    sha256: "30c6bfb1063d87feb9a28409647a14b491d096499d5200d943f4bfdc040e5080",
  },
  {
    file: "supabase/migrations/20261219010000_plb18_plb40_auth_uid_por_linha_nas_policies.sql",
    sha256: "ac8974f2cd0fc4ae19dc482840f2dc873d4921f3c64c49c588d025d2e653f336",
  },
  {
    file: "supabase/migrations/20261212250000_sic051_idempotencia_edicao_orcamento.sql",
    sha256: "93cf53cb660b4529d00116357f7d93dc3867ef6a4ca1b918b1675ed435a883f8",
  },
  {
    file: "supabase/migrations/20261213010000_sic026_alcada_no_orcamento.sql",
    sha256: "b04c7dcdc1780f785aedb821c30fe3c91b33da395ff0e31e38a3021fe77ce63f",
  },
  {
    file: "supabase/migrations/20261213170000_plb18_arte_por_item.sql",
    sha256: "f9dd63b400c9521a165aa9f7ec7b2d3a9f259ed602397c1fce9a7af5661f7b5f",
  },
  {
    file: "supabase/migrations/20261211120000_plb19_competencia_marca.sql",
    sha256: "58d6442679a01ffb659bb552cc4c0025d336bb4c1ca95e97d61569c409d03963",
  },
  {
    file: "supabase/migrations/20261212240000_plb43_conciliacao_tripla.sql",
    sha256: "583d155556f7e2f40e59b3cdb65498410a77a12a7ea94d33391d7859f9f09397",
  },
  {
    file: "supabase/migrations/20261212010000_edg12_cor_vendedor_e_reenvio_automatico.sql",
    sha256: "f517a0056678aecc9efd71a75467d6fe0f4790fdfe09f9a9ea1ff6c1767cc080",
  },
  {
    file: "supabase/migrations/20261212020000_edg12_cron_retry_bitrix.sql",
    sha256: "eec3f03e87198d3ccb088b87805691f4eabc5888040c5a8113316f13aee2df7b",
  },
  {
    file: "supabase/migrations/20261212030000_edg17_roteador_webhooks_entrada.sql",
    sha256: "4801b41f6eb2efb716f25663abba1043a35dcbf12bcc9c5f5237edc7c1d4a301",
  },
  {
    file: "supabase/migrations/20261212260000_sic051_rpc_edicao_idempotente.sql",
    sha256: "3e925ae6014d5209f78c467e157fbb2e6a074fb450e4cdf5bf30d51a8cd168fd",
  },
  {
    file: "supabase/migrations/20261212270000_guardas_c44_c50_policies.sql",
    sha256: "5c69ef3da9ecd306317f1b08ac57b8e76a5fabea84e2896761d81cfeb40d74ad",
  },
  {
    file: "supabase/migrations/20261212280000_c44_entity_versions_policies.sql",
    sha256: "38992e074bacb0a7686d1afe38a793aa2cbd8c0fecc5cacbaacf6efcf457672a",
  },
  {
    file: "supabase/migrations/20261212290000_plb43_conciliacao_tripla_status_en.sql",
    sha256: "0e74ece2b5b994c3d307e70acf830ade418938a60afd23a8596423b2d10f43ab",
  },
  {
    file: "supabase/migrations/20261212310000_kit_share_snapshot.sql",
    sha256: "ea0a8d5f2473534b5ed4a965593f87b7fe7ffca401bcad0dcdb2450bb437c426",
  },
  {
    file: "supabase/migrations/20261213110000_revoke_execute_art_brand_incident_security_definer.sql",
    sha256: "91185b438a188c88a5714b08317e67e06f3cdc606d164dffb07fe98bc9c4f906",
  },
  {
    file: "supabase/migrations/20261213030000_plb13_campanha_no_orcamento.sql",
    sha256: "509bb1939751d84019ca0a1612fa782484ff246f1229365d9d2dc8ec7d5d3cc9",
  },
  {
    file: "supabase/migrations/20261213050000_db25_quote_items_no_realtime.sql",
    sha256: "7f023ff2ed2fa41c823560b2a7322a90cea9e7482c3d9420197875c757f98de4",
  },
  {
    file: "supabase/migrations/20261213060000_db25_hardening_realtime_mede_exposicao.sql",
    sha256: "b08faaaa5b3d7b761ac1fa43682f054fc944ff78d54725ea8e3e225c7fe02c94",
  },
  {
    file: "supabase/migrations/20261213040000_edg29_observacao_e_vendedor_na_projecao_publica.sql",
    sha256: "70d29a22066b086b042b64bfabf9f1d77c00afc9804393e0c7cca31c45fb508a",
  },
  // Migrations historicas ja aplicadas em producao (ledger hash conferido) que
  // estavam fora desta allowlist. Sem elas --check/--require-applied nao enxerga
  // o estado real e a allowlist nao descreve o banco. Todas ja estao no ledger,
  // portanto --apply as pula; servem para reconciliacao, nao para rebuild do zero.
  {
    file: "supabase/migrations/20241231000001_entity_versions.sql",
    sha256: "f143708789008002b9c657f7173279cbc58517c3e8d9dbe1134162e4665f7ed9",
  },
  {
    file: "supabase/migrations/20260915143442_sicoob_reconciliation_baseline.sql",
    sha256: "b96bc1b7c6b35c549cffa652680cc0602d331c511652d636bea906ce87c75408",
  },
  {
    file: "supabase/migrations/20260916140000_sicoob_history_and_view_hardening.sql",
    sha256: "d20d64a496299ff43c019013a68ddd02bae8adf7da9e1f804a831bbf1681cba4",
  },
  {
    file: "supabase/migrations/20260916150000_storage_bucket_reconciliation.sql",
    sha256: "5a4f69280aabc1e64f9b5d31de372e6921d1689f47ea28d2da22625fc2983a50",
  },
  {
    file: "supabase/migrations/20260916160000_revoke_truncate_schema_wide.sql",
    sha256: "7176d5f8330eb286292a3a78d4f7e210820cb6c0bb72e2fc13b61c553370bd5c",
  },
  {
    file: "supabase/migrations/20260916170000_fix_ensure_admin_audit_log_partitions_rls.sql",
    sha256: "32d3e9469c76e6f89a71462fd63d50baee8ce2f7938b18a71c1c54945e24278f",
  },
  {
    file: "supabase/migrations/20260916180000_create_password_reset_requests.sql",
    sha256: "a2f907f2dcf3d3c6e09f160097c83c58e619310949e06680c83a008d002ea23a",
  },
  {
    file: "supabase/migrations/20260916190000_create_audit_log.sql",
    sha256: "d882c1b78bbdd5966ab16e86e20fb6518e2ce9eb161a92606edf31dbc97dc2d4",
  },
  {
    file: "supabase/migrations/20260922150000_reconcile_audit_controls.sql",
    sha256: "ff214dbd9312b54e632685a730cbd1b9650f3ce530c36a54f6a06418f9cc11b9",
  },
  {
    file: "supabase/migrations/20260922151000_migration_health_contract.sql",
    sha256: "783b008d89e6a6c257cea2a218b3996378235858b6a97ceb693c29e448f8a6bf",
  },
  {
    file: "supabase/migrations/20260922152000_group_personalization_templates.sql",
    sha256: "e0d4939cb041fb976ebe30285976e36ae8bbb120210db9f2290de97c002587cc",
  },
  {
    file: "supabase/migrations/20260922161000_repair_sicoob_approval_policy_snapshot.sql",
    sha256: "5fdfbf3a2e7a6d790b34230c81dad873556ed65234f8290a66625dfaf5548321",
  },
  {
    file: "supabase/migrations/20260922162000_sicoob_workflow_function_acl.sql",
    sha256: "d1fb7b6a474f327e98b95cdc94d726197395dea4980be9f8a3cc2c236bbc2231",
  },
  {
    file: "supabase/migrations/20260922163000_revoke_trigger_function_rpc_access.sql",
    sha256: "518198f34b9c1b22357abb544058621b62ed63984d14d307308fb4569bda8b39",
  },
  {
    file: "supabase/migrations/20260922164000_restrict_anonymous_security_definer_rpcs.sql",
    sha256: "d1e153c133b5e58268ac598310320097f4abd8e243bef535aee17f771ec35029",
  },
  {
    file: "supabase/migrations/20260922165000_scope_public_role_helpers_to_actor.sql",
    sha256: "6cadc3185620a13c5d88c87ae070dc887e286f27073388e5a8d3b6216a32ac4f",
  },
  {
    file: "supabase/migrations/20260922166000_tighten_anonymous_security_definer_allowlist.sql",
    sha256: "d7809d98cdcc253a8a1b19a44c66fee508bc91f0237718023951404548d8d4d4",
  },
  {
    file: "supabase/migrations/20260922167000_align_security_definer_acl_gate.sql",
    sha256: "b227f7df11320414250b4a56551058b57658e74ca2a912f90303bb8b076aa84d",
  },
  {
    file: "supabase/migrations/20260922190000_audit_effective_function_acl.sql",
    sha256: "2dd211ec14923a1532b31eebdc450eb6f09b0a43a68dd4595b5c8d53c43bc706",
  },
  {
    file: "supabase/migrations/20260922200000_public_quote_approval_contract.sql",
    sha256: "cafcc0991dcf6683d7bcf6b08dd413b1632958db405208345bb513774488aaf0",
  },
  {
    file: "supabase/migrations/20260922210000_sicoob_approval_notification_outbox.sql",
    sha256: "a63d7826b14cb6ede3de08606f57f0e918c09ea9950971c64003533d37c9c4e5",
  },
  {
    file: "supabase/migrations/20260922223000_sicoob_approval_outbox_followup.sql",
    sha256: "3a49d371000b3eb3e33238fc6c2e297da0ec4afd709f67fe0e263d9f76f4bf5a",
  },
  {
    file: "supabase/migrations/20260922224000_sicoob_policy_helper_wrappers.sql",
    sha256: "c1c0be6f2f20cb3d96811cb3302da7713a8fec926359ec7ccb533d8ff29e119d",
  },
  {
    file: "supabase/migrations/20260922224100_sicoob_storage_policy_wrapper.sql",
    sha256: "eafaad7014f3aafcfc3837201d7628fd89393267d7adb2a201a64bdbaab20221",
  },
  {
    file: "supabase/migrations/20260922224200_sicoob_policy_helper_grants.sql",
    sha256: "3f3e9f0b01ac4a64ee3909ff29b56a8f45e97aa198c94e04dcc6d4591cfe22a1",
  },
  {
    file: "supabase/migrations/20260922224300_schedule_sicoob_approval_worker.sql",
    sha256: "79307e8a03a7184c4704b775e666dac2feab9d89936966ec3eaaa6f16ba20e02",
  },
  {
    file: "supabase/migrations/20260922224400_audit_empty_rls_policies.sql",
    sha256: "bd87217123585c8f27a5cd6c99f1c4738f9aec3f12f3c8c1e507309e0414de1f",
  },
  {
    file: "supabase/migrations/20260922224500_convert_quote_to_sicoob_order.sql",
    sha256: "e165d80b89df48da630d0d91dcb67bcecbb90d2c9e1ba4f15b8f98a5dcdbb960",
  },
  {
    file: "supabase/migrations/20260922224600_mutate_sicoob_order_items_atomic.sql",
    sha256: "6f52be968c8be41833766af59bf8be84e56e4a7180a43b2f2d5ac02126eeee84",
  },
  {
    file: "supabase/migrations/20260922224700_validate_sicoob_order_documents.sql",
    sha256: "bbf759640dfbf9929ff7f054432876e2859206d77e8f2043845e6f35ec2b0336",
  },
  {
    file: "supabase/migrations/20260922224800_consolidate_quotes_atomic.sql",
    sha256: "f49553fbbeceee2ea806039448f83f728247b1fe66bbc0ef87e06be9ed9b7463",
  },
  {
    file: "supabase/migrations/20260922224900_consolidation_referential_integrity.sql",
    sha256: "f3fdc4834f2b32e07d1d11269d52c6e44a528c63a8ae01f9fd66e6ada0d94a90",
  },
  {
    file: "supabase/migrations/20260922225000_secure_public_quote_approval.sql",
    sha256: "d769f62549cb172b45b09c7db23d042bab94c947905f7692a1abaad2495d558b",
  },
  {
    file: "supabase/migrations/20260922225100_sicoob_canonical_fulfillment.sql",
    sha256: "8d98f2089a9a8ca5925c71c4fa09a08d902cddb79cffd4726df9c1cc67e3f1c0",
  },
  {
    file: "supabase/migrations/20260922225200_materialize_overdue_sicoob_payments.sql",
    sha256: "e42d56c123ba99886e7bcb9534963b9617856f2f230e7d021b4e81cbaf8fcc49",
  },
  {
    file: "supabase/migrations/20260922225300_sicoob_approval_outbox_reconciliation.sql",
    sha256: "3cfd6319cfd1c1a87e34470b2ad258b2cff716ab08f9fee94e4537b21d5af03b",
  },
  {
    file: "supabase/migrations/20260922225400_sicoob_operational_integrity.sql",
    sha256: "321d29018b5825897cee62bd12ba9c73360b4897bbd0e96f1249f7f82f8cdd0b",
  },
  {
    file: "supabase/migrations/20260922225500_monitor_sicoob_approval_worker.sql",
    sha256: "0b1b727c5e5696105beee481f0e4f7f1fe73dae311da94941e02cbb4a3a030ba",
  },
  {
    file: "supabase/migrations/20260922225600_sicoob_document_quarantine_gate.sql",
    sha256: "d96e781b1a227bf27f5cdea2755fdc4a407c59cb59cb0197985cec0586a5f4cc",
  },
  {
    file: "supabase/migrations/20260923100000_validate_sicoob_historical_constraints.sql",
    sha256: "6fdf51046ac60aab575cf30bbf1ac2b67385715e38bd5e2b4bae85fd1ebb9a2c",
  },
  {
    file: "supabase/migrations/20260923110000_harden_internal_operations.sql",
    sha256: "b811274d71dfa17f8d4e73e0bb26598bf80214cd5a25db67915bc88f97366cfc",
  },
  {
    file: "supabase/migrations/20260923111000_schedule_secure_export_worker.sql",
    sha256: "c1e632f880e336906bc104cb3d882abaa3e39c3eba015520cd94b6552ed09787",
  },
  {
    file: "supabase/migrations/20260923112000_fix_connection_sync_and_favorites.sql",
    sha256: "72c5c6e1020fa2612e210a59bfd9b42ec5bcef9ce2b06824d6a624d702ce5851",
  },
  {
    file: "supabase/migrations/20260923130000_secure_sicoob_documents_and_exports.sql",
    sha256: "bcae3987582c6d0c83e7bad04f0e59d910c7c11763f61688f128478eb985d948",
  },
  {
    file: "supabase/migrations/20260923140000_secure_legacy_connection_crons.sql",
    sha256: "971084ea5f5b7779fb24ae2b26859af147582c26dfedb917bc9db9dc2045486d",
  },
  {
    file: "supabase/migrations/20260927100000_quote_history_immutable.sql",
    sha256: "d9ce3e587d910802840e4795974365142037502b6020bb7e6bf4c669e8883204",
  },
  {
    file: "supabase/migrations/20260927109950_quote_status_enum_preflight.sql",
    sha256: "a5883a09d5ed0e2baa424ec29934008ec8b0ec45462c145f8984cc875df9c018",
  },
  {
    file: "supabase/migrations/20260927110000_bulk_quote_status_atomic.sql",
    sha256: "bce7735ae42280b5b001008f8f73dc605fbe46ae8bc3282f43ec5af8aa1b1597",
  },
  {
    file: "supabase/migrations/20260927110050_quote_status_enum_compatibility.sql",
    sha256: "b5be738c49e13cc6a6a9a3831cc618b9b2401c65e5604a3116096ebcdf9037bf",
  },
  {
    file: "supabase/migrations/20260927110100_quote_status_workflow_enum.sql",
    sha256: "5bb13d50a6023a4bdb884ec51ead1376aba48c5b07c5c195f40f84cb5784be9f",
  },
  {
    file: "supabase/migrations/20260927110200_quote_status_workflow_validation.sql",
    sha256: "acbd478a00e4cc3cf6021ab50e2c6b93fd8080ed5be78242a8c0f406e3504ee3",
  },
  {
    file: "supabase/migrations/20260927162240_discount_approval_atomic.sql",
    sha256: "29a0fae3632d3f903ac28d64f6a6ba77db00ad13585918fb18711457f0385701",
  },
  {
    file: "supabase/migrations/20260927163021_quote_pdf_approval_atomic.sql",
    sha256: "bae4de3fee6d31e0b5069fe31de7707af499479d0e374d6bde7d2dbb61731b07",
  },
  {
    file: "supabase/migrations/20260927193000_sicoob_cross_cooperative_rls.sql",
    sha256: "61af1eb5defc6713b60343b265ddcbc9a2ee9dbd91d3d307cb8f07484ff67057",
  },
  {
    file: "supabase/migrations/20260927194036_restore_notification_preferences.sql",
    sha256: "3010fc2bd03e3288e56b436777959da99857c73950fb9f62ee2ae36fc267bef0",
  },
  {
    file: "supabase/migrations/20260927200207_duplicate_order_atomic.sql",
    sha256: "104b9ddc9ffd17b1a347d2f3d2e6819c29584083015c16f1c7a9d78946cbead0",
  },
  {
    file: "supabase/migrations/20260927200500_atomic_order_webhook_guard.sql",
    sha256: "4f57811266ec1496c22057b63df2869b6da2847186f3014d5c7753298a30a641",
  },
  {
    file: "supabase/migrations/20260927201017_order_duplicate_fk_indexes.sql",
    sha256: "9a11cee29b0b97f91a3fa583669ee7a861a4d8268936c01f7955852b3c839f5d",
  },
  {
    file: "supabase/migrations/20260927203000_sicoob_approval_delegations.sql",
    sha256: "e7471ee6d179c65286021132a5b5da7ab38155a2aff2fedd1b4888789ddafe8a",
  },
  {
    file: "supabase/migrations/20260927204500_sicoob_delegated_authority_indicator.sql",
    sha256: "84fd2324e330367cda0a13069227ddf6550c7ce462159c3dead7d10e54d2eb16",
  },
  {
    file: "supabase/migrations/20260927210000_sicoob_reorder_catalog_validity.sql",
    sha256: "5f652da8d6d2372ae3a7f65f576ec7215dd903b40ebe297c58cc44613fabdb41",
  },
  {
    file: "supabase/migrations/20260927213000_sicoob_consolidation_concurrency.sql",
    sha256: "9f27b62c3e450a0dcdb4e5384665538b0580bbf37cebf97d1285f5ac0f268a7a",
  },
  {
    file: "supabase/migrations/20260927220000_sicoob_institutional_invitations.sql",
    sha256: "4ced07905d5f6a5d7a08b279bab9b39797b12fdf34b4143979759d378bf2f5ad",
  },
  {
    file: "supabase/migrations/20260927220500_sicoob_invitation_acl_gate.sql",
    sha256: "67cffc7cbd29c0d39e7ae8aa55ff4efa7938fcd596d573ea46eb59ab0e926c99",
  },
  {
    file: "supabase/migrations/20260927221000_sicoob_role_helper_target_validation.sql",
    sha256: "787473bcbfbd9e661191bb5e269ae0e83f77d143ab134f86c6b216c5561c4421",
  },
  {
    file: "supabase/migrations/20260927221500_sicoob_invitation_existing_account.sql",
    sha256: "98a94d38f516e2c52dde7661c00a1bf47f551c474adc1b8f65f8747d93751410",
  },
  {
    file: "supabase/migrations/20261015230500_reconcile_search_analytics_telemetry.sql",
    sha256: "df24ac086477a0672a305a7eca6a08603e1594faf870053a25c6ba5271d31f75",
  },
  {
    file: "supabase/migrations/20261015233500_restrict_search_analytics_grants.sql",
    sha256: "f2f495fca56a53597fa5d9f0aa63c0f47a7ecb05679453b7093abf2ffba99f04",
  },
  {
    file: "supabase/migrations/20261015235000_consolidate_search_analytics_select_policy.sql",
    sha256: "69848af7469db6e9fd360afea19db08ecf2dfdf45e83c3be10402c04502a5757",
  },
  {
    file: "supabase/migrations/20261015235500_search_analytics_legacy_insert_compatibility.sql",
    sha256: "715570bc8424a073e6fb8d78bf7e4f364bb89c46f354241d2ef359fa91e5b3a4",
  },
  {
    file: "supabase/migrations/20261016000000_assert_search_analytics_contract.sql",
    sha256: "1fe51b07889b172928733519a16c773f7e999ed079e4c389dc82168fbcb4f3bb",
  },
  {
    file: "supabase/migrations/20261016160000_validate_search_analytics_payload.sql",
    sha256: "0639403595cecd401567fcf6085d8d0189f3dbf8f689b71e5b4d1a6ac2d2411f",
  },
  {
    file: "supabase/migrations/20261016163000_harden_ai_usage_quotas.sql",
    sha256: "260d73e61838ad51396d575a63ca831a9f15cafea2ed0a2d3e3f2cbc1a37bcb8",
  },
  {
    file: "supabase/migrations/20261016170000_restore_public_favorite_shares.sql",
    sha256: "e25bc419658cf591823453e31bc9934c88b91b566e389e2da65ecf9d8fe15cba",
  },
  {
    file: "supabase/migrations/20261016171500_secure_public_favorite_share_rpc.sql",
    sha256: "451fa0638a1b268e30f1964d062dd848c5e261879049d70b5b6ed27f4f743199",
  },
  {
    file: "supabase/migrations/20261016172000_minimize_public_favorite_share_payload.sql",
    sha256: "08fc596029513f8114eb470d00f05267423e26243f80c9619a833fa64b64b449",
  },
  {
    file: "supabase/migrations/20261016173000_remove_redundant_pa_budget_select_policy.sql",
    sha256: "ae37ac710e0e67d8f4d358fa1209d19afb4204fe157bba685228a843f32d11f1",
  },
  {
    file: "supabase/migrations/20261022230000_repair_migration_ledger_and_harden_search_path.sql",
    sha256: "b7b603513980448ddce917e00aa962519f392773cd1e7498782ef3f63e19f7a8",
  },
  {
    file: "supabase/migrations/20261213180000_adm03_newsletter_captacao.sql",
    sha256: "d91d9aea964835482ec6af777c02750f55d010d3f1a6416500f32664b0d0fa6a",
  },
  {
    file: "supabase/migrations/20261213130000_plb27_baixa_ocorrencia_por_item.sql",
    sha256: "4a7ca95ba0742a041d05b7885be5fc4e2ac7d0d2d51099294ec9909190f47289",
  },
  {
    file: "supabase/migrations/20261213160000_sic026_unificar_alcada_do_orcamento.sql",
    sha256: "69e72207ddd5514c2df5c7a1c6b1c740f8b67841d1a551c60d20ca05b3067e8b",
  },
  {
    file: "supabase/migrations/20261213020000_audit_log_partitions_rls_initplan.sql",
    sha256: "f7dba5c593accbd025b2cd0645fe6cd0c23a47ce19168effa227f548c69a1e4d",
  },
  {
    file: "supabase/migrations/20261218130000_fix_generate_secure_token_extensions.sql",
    sha256: "88781f1f6bebb95a0efdb62af41bcad76f7dff77856a3698e6bbe618569b3c88",
  },
  {
    file: "supabase/migrations/20261218140000_ext_aud10_09_competencia_fuso_brasilia.sql",
    sha256: "dae0ced5edd1803dbe10715f34bb5757606489eac7735e57d283e0ef24f8dfee",
  },
  {
    file: "supabase/migrations/20261218150000_sic054_aprovacao_singular_servidor.sql",
    sha256: "b6de983a34870c151fdfcdee4880f714ce84976e9605bad88a8ef9902f916ded",
  },
  {
    file: "supabase/migrations/20261218160000_a05_delegacao_leitura_pedido.sql",
    sha256: "7bd4e544fc5302a07a18180aa4ef48bffdb36f1504a1516639036d13b883c898",
  },
  {
    file: "supabase/migrations/20261218170000_f01_verba_move_order_sem_cliente.sql",
    sha256: "e3164b9107e9a5b1a7cd19a793b8a73ff3b16fda10fb8280cd467c3640facc1b",
  },
  {
    file: "supabase/migrations/20261218180000_aud10_06_storage_personalization_upload.sql",
    sha256: "81eb5e2aceabaee6aee2c03e956fef70bfc33fcb2deb85200de8c0cf458a1c50",
  },
  {
    file: "supabase/migrations/20261218190000_a07_reset_senha_insert_anon.sql",
    sha256: "5bbcf4541ac4b6210674c9ff9e8e7aee7bd9979d0af9ce6d11a9c5e5803cd416",
  },
  {
    file: "supabase/migrations/20261218200000_plb10_tributos_no_salvamento_atomico.sql",
    sha256: "5a64e8eda54c2b68dd471e84889cf88359d997182ae3909dbf9a9178ae476638",
  },
  {
    file: "supabase/migrations/20261218210000_sic026_alcada_compatibilidade_texto.sql",
    sha256: "e31418c1a3ef8bb0319696190f2d7b7bad95a41a1d23044411396ad3ac0ca2c5",
  },
  {
    file: "supabase/migrations/20261218220000_plb27_baixa_ocorrencia_reenvio.sql",
    sha256: "b24b563e9c7962d3add9b7a59842d19f5738c7c5c37154a9db8f0842eda74f36",
  },
  {
    file: "supabase/migrations/20261218230000_whatsapp_provedor_zapp_web_v2.sql",
    sha256: "981a89855744cabf9d465c80a95eb67a4d3462e5272b4aae3830c95ba7d494f1",
  },
  {
    file: "supabase/migrations/20261219000000_plb40_restaura_escopo_do_insert_de_comentario.sql",
    sha256: "caedeace52486bbda75ae11bbba290a05f5004df0547ad6efda92b4d199c14a4",
  },
  {
    file: "supabase/migrations/20261221120000_plc42_crm_nativo_substitui_bitrix24.sql",
    sha256: "32f775704c6e095bfcd2f9764299425d4d159b9b7b9341a4e850229a46efc84e",
  },
  {
    file: "supabase/migrations/20261216210000_db12_rotacao_chave_evidencia_e_travas_legadas.sql",
    sha256: "4b3caa5cf11785afcdc02cca108699fcaae0bfe215213458b66db187d4a8d5b8",
  },
  {
    file: "supabase/migrations/20261215190000_var020_vinculo_ativo_nos_gates.sql",
    sha256: "c5638d715ab1fa1426039e55790119aa37f6b94c5f810c19357967babcff2a0e",
  },
  {
    file: "supabase/migrations/20261219030000_sic054_aval_da_singular_fora_do_proprio_pa.sql",
    sha256: "1381c4d510c139ca96240debb9abb73f4860f4c422702ee970078fd89f087733",
  },
  {
    file: "supabase/migrations/20261219040000_pla_t056_verba_mensal_do_pa_no_servidor.sql",
    sha256: "6a17d23b8b72296fdd9bcd9ea71b03a61345fc5809d977c947e8385401e763f1",
  },
  {
    file: "supabase/migrations/20261222040000_rls_backup_bitrix_deny_all.sql",
    sha256: "693497731e454b3808fa0ab320d73e9fe16559577880b5a8f8c1d9bcc3521a8a",
  },
  {
    file: "supabase/migrations/20261221150000_plc43_remove_colunas_bitrix_de_quotes.sql",
    sha256: "51df96fda10291217cff2cd0ee4f3db7ecb319d91694668b0e7ea14acc7dda1f",
  },
  {
  {
    file: "supabase/migrations/20241231000001_entity_versions.sql",
    sha256: "f143708789008002b9c657f7173279cbc58517c3e8d9dbe1134162e4665f7ed9",
  },
  {
    file: "supabase/migrations/20260827102000_guardrails_integration_secrets_mv_benchmark.sql",
    sha256: "ab113721356c5a643e72fd222410a1586b612406ac0b206a07984dcaaa6b000f",
  },
  {
    file: "supabase/migrations/20260915143442_sicoob_reconciliation_baseline.sql",
    sha256: "b96bc1b7c6b35c549cffa652680cc0602d331c511652d636bea906ce87c75408",
  },
  {
    file: "supabase/migrations/20260916140000_sicoob_history_and_view_hardening.sql",
    sha256: "d20d64a496299ff43c019013a68ddd02bae8adf7da9e1f804a831bbf1681cba4",
  },
  {
    file: "supabase/migrations/20260916150000_storage_bucket_reconciliation.sql",
    sha256: "5a4f69280aabc1e64f9b5d31de372e6921d1689f47ea28d2da22625fc2983a50",
  },
  {
    file: "supabase/migrations/20260916160000_revoke_truncate_schema_wide.sql",
    sha256: "7176d5f8330eb286292a3a78d4f7e210820cb6c0bb72e2fc13b61c553370bd5c",
  },
  {
    file: "supabase/migrations/20260916170000_fix_ensure_admin_audit_log_partitions_rls.sql",
    sha256: "32d3e9469c76e6f89a71462fd63d50baee8ce2f7938b18a71c1c54945e24278f",
  },
  {
    file: "supabase/migrations/20260916180000_create_password_reset_requests.sql",
    sha256: "a2f907f2dcf3d3c6e09f160097c83c58e619310949e06680c83a008d002ea23a",
  },
  {
    file: "supabase/migrations/20260916190000_create_audit_log.sql",
    sha256: "d882c1b78bbdd5966ab16e86e20fb6518e2ce9eb161a92606edf31dbc97dc2d4",
  },
  {
    file: "supabase/migrations/20260922150000_reconcile_audit_controls.sql",
    sha256: "ff214dbd9312b54e632685a730cbd1b9650f3ce530c36a54f6a06418f9cc11b9",
  },
  {
    file: "supabase/migrations/20260922151000_migration_health_contract.sql",
    sha256: "783b008d89e6a6c257cea2a218b3996378235858b6a97ceb693c29e448f8a6bf",
  },
  {
    file: "supabase/migrations/20260922152000_group_personalization_templates.sql",
    sha256: "e0d4939cb041fb976ebe30285976e36ae8bbb120210db9f2290de97c002587cc",
  },
  {
    file: "supabase/migrations/20260922161000_repair_sicoob_approval_policy_snapshot.sql",
    sha256: "5fdfbf3a2e7a6d790b34230c81dad873556ed65234f8290a66625dfaf5548321",
  },
  {
    file: "supabase/migrations/20260922162000_sicoob_workflow_function_acl.sql",
    sha256: "d1fb7b6a474f327e98b95cdc94d726197395dea4980be9f8a3cc2c236bbc2231",
  },
  {
    file: "supabase/migrations/20260922163000_revoke_trigger_function_rpc_access.sql",
    sha256: "518198f34b9c1b22357abb544058621b62ed63984d14d307308fb4569bda8b39",
  },
  {
    file: "supabase/migrations/20260922164000_restrict_anonymous_security_definer_rpcs.sql",
    sha256: "d1e153c133b5e58268ac598310320097f4abd8e243bef535aee17f771ec35029",
  },
  {
    file: "supabase/migrations/20260922165000_scope_public_role_helpers_to_actor.sql",
    sha256: "6cadc3185620a13c5d88c87ae070dc887e286f27073388e5a8d3b6216a32ac4f",
  },
  {
    file: "supabase/migrations/20260922166000_tighten_anonymous_security_definer_allowlist.sql",
    sha256: "d7809d98cdcc253a8a1b19a44c66fee508bc91f0237718023951404548d8d4d4",
  },
  {
    file: "supabase/migrations/20260922167000_align_security_definer_acl_gate.sql",
    sha256: "b227f7df11320414250b4a56551058b57658e74ca2a912f90303bb8b076aa84d",
  },
  {
    file: "supabase/migrations/20260922190000_audit_effective_function_acl.sql",
    sha256: "2dd211ec14923a1532b31eebdc450eb6f09b0a43a68dd4595b5c8d53c43bc706",
  },
  {
    file: "supabase/migrations/20260922200000_public_quote_approval_contract.sql",
    sha256: "cafcc0991dcf6683d7bcf6b08dd413b1632958db405208345bb513774488aaf0",
  },
  {
    file: "supabase/migrations/20260922210000_sicoob_approval_notification_outbox.sql",
    sha256: "a63d7826b14cb6ede3de08606f57f0e918c09ea9950971c64003533d37c9c4e5",
  },
  {
    file: "supabase/migrations/20260922223000_sicoob_approval_outbox_followup.sql",
    sha256: "3a49d371000b3eb3e33238fc6c2e297da0ec4afd709f67fe0e263d9f76f4bf5a",
  },
  {
    file: "supabase/migrations/20260922224000_sicoob_policy_helper_wrappers.sql",
    sha256: "c1c0be6f2f20cb3d96811cb3302da7713a8fec926359ec7ccb533d8ff29e119d",
  },
  {
    file: "supabase/migrations/20260922224100_sicoob_storage_policy_wrapper.sql",
    sha256: "eafaad7014f3aafcfc3837201d7628fd89393267d7adb2a201a64bdbaab20221",
  },
  {
    file: "supabase/migrations/20260922224200_sicoob_policy_helper_grants.sql",
    sha256: "3f3e9f0b01ac4a64ee3909ff29b56a8f45e97aa198c94e04dcc6d4591cfe22a1",
  },
  {
    file: "supabase/migrations/20260922224300_schedule_sicoob_approval_worker.sql",
    sha256: "79307e8a03a7184c4704b775e666dac2feab9d89936966ec3eaaa6f16ba20e02",
  },
  {
    file: "supabase/migrations/20260922224400_audit_empty_rls_policies.sql",
    sha256: "bd87217123585c8f27a5cd6c99f1c4738f9aec3f12f3c8c1e507309e0414de1f",
  },
  {
    file: "supabase/migrations/20260922224500_convert_quote_to_sicoob_order.sql",
    sha256: "e165d80b89df48da630d0d91dcb67bcecbb90d2c9e1ba4f15b8f98a5dcdbb960",
  },
  {
    file: "supabase/migrations/20260922224600_mutate_sicoob_order_items_atomic.sql",
    sha256: "6f52be968c8be41833766af59bf8be84e56e4a7180a43b2f2d5ac02126eeee84",
  },
  {
    file: "supabase/migrations/20260922224700_validate_sicoob_order_documents.sql",
    sha256: "bbf759640dfbf9929ff7f054432876e2859206d77e8f2043845e6f35ec2b0336",
  },
  {
    file: "supabase/migrations/20260922224800_consolidate_quotes_atomic.sql",
    sha256: "f49553fbbeceee2ea806039448f83f728247b1fe66bbc0ef87e06be9ed9b7463",
  },
  {
    file: "supabase/migrations/20260922224900_consolidation_referential_integrity.sql",
    sha256: "f3fdc4834f2b32e07d1d11269d52c6e44a528c63a8ae01f9fd66e6ada0d94a90",
  },
  {
    file: "supabase/migrations/20260922225000_secure_public_quote_approval.sql",
    sha256: "d769f62549cb172b45b09c7db23d042bab94c947905f7692a1abaad2495d558b",
  },
  {
    file: "supabase/migrations/20260922225100_sicoob_canonical_fulfillment.sql",
    sha256: "8d98f2089a9a8ca5925c71c4fa09a08d902cddb79cffd4726df9c1cc67e3f1c0",
  },
  {
    file: "supabase/migrations/20260922225200_materialize_overdue_sicoob_payments.sql",
    sha256: "e42d56c123ba99886e7bcb9534963b9617856f2f230e7d021b4e81cbaf8fcc49",
  },
  {
    file: "supabase/migrations/20260922225300_sicoob_approval_outbox_reconciliation.sql",
    sha256: "3cfd6319cfd1c1a87e34470b2ad258b2cff716ab08f9fee94e4537b21d5af03b",
  },
  {
    file: "supabase/migrations/20260922225400_sicoob_operational_integrity.sql",
    sha256: "321d29018b5825897cee62bd12ba9c73360b4897bbd0e96f1249f7f82f8cdd0b",
  },
  {
    file: "supabase/migrations/20260922225500_monitor_sicoob_approval_worker.sql",
    sha256: "0b1b727c5e5696105beee481f0e4f7f1fe73dae311da94941e02cbb4a3a030ba",
  },
  {
    file: "supabase/migrations/20260922225600_sicoob_document_quarantine_gate.sql",
    sha256: "d96e781b1a227bf27f5cdea2755fdc4a407c59cb59cb0197985cec0586a5f4cc",
  },
  {
    file: "supabase/migrations/20260923100000_validate_sicoob_historical_constraints.sql",
    sha256: "6fdf51046ac60aab575cf30bbf1ac2b67385715e38bd5e2b4bae85fd1ebb9a2c",
  },
  {
    file: "supabase/migrations/20260923110000_harden_internal_operations.sql",
    sha256: "b811274d71dfa17f8d4e73e0bb26598bf80214cd5a25db67915bc88f97366cfc",
  },
  {
    file: "supabase/migrations/20260923111000_schedule_secure_export_worker.sql",
    sha256: "c1e632f880e336906bc104cb3d882abaa3e39c3eba015520cd94b6552ed09787",
  },
  {
    file: "supabase/migrations/20260923112000_fix_connection_sync_and_favorites.sql",
    sha256: "72c5c6e1020fa2612e210a59bfd9b42ec5bcef9ce2b06824d6a624d702ce5851",
  },
  {
    file: "supabase/migrations/20260923130000_secure_sicoob_documents_and_exports.sql",
    sha256: "bcae3987582c6d0c83e7bad04f0e59d910c7c11763f61688f128478eb985d948",
  },
  {
    file: "supabase/migrations/20260923140000_secure_legacy_connection_crons.sql",
    sha256: "971084ea5f5b7779fb24ae2b26859af147582c26dfedb917bc9db9dc2045486d",
  },
  {
    file: "supabase/migrations/20260927100000_quote_history_immutable.sql",
    sha256: "d9ce3e587d910802840e4795974365142037502b6020bb7e6bf4c669e8883204",
  },
  {
    file: "supabase/migrations/20260927109950_quote_status_enum_preflight.sql",
    sha256: "a5883a09d5ed0e2baa424ec29934008ec8b0ec45462c145f8984cc875df9c018",
  },
  {
    file: "supabase/migrations/20260927110000_bulk_quote_status_atomic.sql",
    sha256: "bce7735ae42280b5b001008f8f73dc605fbe46ae8bc3282f43ec5af8aa1b1597",
  },
  {
    file: "supabase/migrations/20260927110050_quote_status_enum_compatibility.sql",
    sha256: "b5be738c49e13cc6a6a9a3831cc618b9b2401c65e5604a3116096ebcdf9037bf",
  },
  {
    file: "supabase/migrations/20260927110100_quote_status_workflow_enum.sql",
    sha256: "5bb13d50a6023a4bdb884ec51ead1376aba48c5b07c5c195f40f84cb5784be9f",
  },
  {
    file: "supabase/migrations/20260927110200_quote_status_workflow_validation.sql",
    sha256: "acbd478a00e4cc3cf6021ab50e2c6b93fd8080ed5be78242a8c0f406e3504ee3",
  },
  {
    file: "supabase/migrations/20260927162240_discount_approval_atomic.sql",
    sha256: "29a0fae3632d3f903ac28d64f6a6ba77db00ad13585918fb18711457f0385701",
  },
  {
    file: "supabase/migrations/20260927163021_quote_pdf_approval_atomic.sql",
    sha256: "bae4de3fee6d31e0b5069fe31de7707af499479d0e374d6bde7d2dbb61731b07",
  },
  {
    file: "supabase/migrations/20260927193000_sicoob_cross_cooperative_rls.sql",
    sha256: "61af1eb5defc6713b60343b265ddcbc9a2ee9dbd91d3d307cb8f07484ff67057",
  },
  {
    file: "supabase/migrations/20260927194036_restore_notification_preferences.sql",
    sha256: "3010fc2bd03e3288e56b436777959da99857c73950fb9f62ee2ae36fc267bef0",
  },
  {
    file: "supabase/migrations/20260927200207_duplicate_order_atomic.sql",
    sha256: "104b9ddc9ffd17b1a347d2f3d2e6819c29584083015c16f1c7a9d78946cbead0",
  },
  {
    file: "supabase/migrations/20260927200500_atomic_order_webhook_guard.sql",
    sha256: "4f57811266ec1496c22057b63df2869b6da2847186f3014d5c7753298a30a641",
  },
  {
    file: "supabase/migrations/20260927201017_order_duplicate_fk_indexes.sql",
    sha256: "9a11cee29b0b97f91a3fa583669ee7a861a4d8268936c01f7955852b3c839f5d",
  },
  {
    file: "supabase/migrations/20260927203000_sicoob_approval_delegations.sql",
    sha256: "e7471ee6d179c65286021132a5b5da7ab38155a2aff2fedd1b4888789ddafe8a",
  },
  {
    file: "supabase/migrations/20260927204500_sicoob_delegated_authority_indicator.sql",
    sha256: "84fd2324e330367cda0a13069227ddf6550c7ce462159c3dead7d10e54d2eb16",
  },
  {
    file: "supabase/migrations/20260927210000_sicoob_reorder_catalog_validity.sql",
    sha256: "5f652da8d6d2372ae3a7f65f576ec7215dd903b40ebe297c58cc44613fabdb41",
  },
  {
    file: "supabase/migrations/20260927213000_sicoob_consolidation_concurrency.sql",
    sha256: "9f27b62c3e450a0dcdb4e5384665538b0580bbf37cebf97d1285f5ac0f268a7a",
  },
  {
    file: "supabase/migrations/20260927220000_sicoob_institutional_invitations.sql",
    sha256: "4ced07905d5f6a5d7a08b279bab9b39797b12fdf34b4143979759d378bf2f5ad",
  },
  {
    file: "supabase/migrations/20260927220500_sicoob_invitation_acl_gate.sql",
    sha256: "67cffc7cbd29c0d39e7ae8aa55ff4efa7938fcd596d573ea46eb59ab0e926c99",
  },
  {
    file: "supabase/migrations/20260927221000_sicoob_role_helper_target_validation.sql",
    sha256: "787473bcbfbd9e661191bb5e269ae0e83f77d143ab134f86c6b216c5561c4421",
  },
  {
    file: "supabase/migrations/20260927221500_sicoob_invitation_existing_account.sql",
    sha256: "98a94d38f516e2c52dde7661c00a1bf47f551c474adc1b8f65f8747d93751410",
  },
  {
    file: "supabase/migrations/20260928140600_rls_deny_all_internal_tables.sql",
    sha256: "00a3379cc3a0a5942c193b55e9e98a5d29bb70ec9bfd8b085a6b6461dddcedf3",
  },
  {
    file: "supabase/migrations/20260928162048_quote_save_idempotency.sql",
    sha256: "37944cf181bebbe5fe934b3409cf16d7a83883fc6c1a43e79beca9881c64f78b",
  },
  {
    file: "supabase/migrations/20260928173500_harden_quote_save_idempotency.sql",
    sha256: "b22de15e17e3b90f436a0ea4b55af36cd43303f821f81d55f3e8414df8155e66",
  },
  {
    file: "supabase/migrations/20260928182000_idempotent_quote_status_notifications.sql",
    sha256: "1bfe27ba7e9fddcfe08ed6fb16e1d0bd056cdff95b60a9a61a8f2548337a1a12",
  },
  {
    file: "supabase/migrations/20261002120000_quote_items_identity_preservation.sql",
    sha256: "91981250b714f3945fe450654eacdc47534f20a696ad62e29507ad5ceb6c9beb",
  },
  {
    file: "supabase/migrations/20261002160000_quote_items_id_format_validation.sql",
    sha256: "08426b1a05f7af3421035408d3d02d72d5a23d9c3261bdb2c9c6af8cb1621d73",
  },
  {
    file: "supabase/migrations/20261007212428_remove_obsolete_admin_audit_crons.sql",
    sha256: "1300c79473d64da3513453d61ab876914bc871e67e0a808a9cece0266b011696",
  },
  {
    file: "supabase/migrations/20261007214000_harden_remaining_function_search_paths.sql",
    sha256: "f2a64d01abbd63c2de231fbba6640742bc5ea69e2a108b88269963a65d289811",
  },
  {
    file: "supabase/migrations/20261007220500_revoke_anon_security_helper_execute.sql",
    sha256: "9f1b97bccc4e58b04c23c81db3858d772b4bec89c1804d84674157bf9a202e15",
  },
  {
    file: "supabase/migrations/20261007223000_consolidate_mcp_api_key_audit_triggers.sql",
    sha256: "34f0808a6652910272d7b6149c27662f539aad60daff8c699fc0427319480ab4",
  },
  {
    file: "supabase/migrations/20261007230000_optimize_foreign_keys_and_duplicate_indexes.sql",
    sha256: "3384be5a4f330beae08085e075932c575043337f956a35355aadc14c146e29c1",
  },
  {
    file: "supabase/migrations/20261007231500_optimize_rls_auth_initplans.sql",
    sha256: "dea4699031202f9585e8f5a719f2aa18902a4a7102c1a5f4d4a679dd69862aae",
  },
  {
    file: "supabase/migrations/20261007233000_consolidate_permissive_rls_policies.sql",
    sha256: "0569dcbf761e9362c99cf54692d1e8ed45d6c7507c928dedb573a48519f1ed07",
  },
  {
    file: "supabase/migrations/20261008010000_fix_plpgsql_lint_failures.sql",
    sha256: "4783e63b4fc12fd2800331278f81863263719d5cd7db235e86daf07c243bb6b8",
  },
  {
    file: "supabase/migrations/20261008023000_fix_profiles_update_rls_recursion.sql",
    sha256: "75cac09536a3d6a6f8c4a9bcd63705bdc3df2ca4429522c3bb50e6757710cbf3",
  },
  {
    file: "supabase/migrations/20261008030000_fix_sicoob_admin_audit_system_actor.sql",
    sha256: "9d0b40769b2098ebe6c3495db62010456a6fbe4dcb0013a17e8c5b2f08547b4b",
  },
  {
    file: "supabase/migrations/20261008043000_fix_anon_rls_and_semantic_ranking.sql",
    sha256: "cd03ea4e602b78c56053bfe2af3817658a6d45dca03f8fa0cb52250177cda030",
  },
  {
    file: "supabase/migrations/20261008123000_fix_favorite_items_upsert_conflict.sql",
    sha256: "79496a33511eb0fcba9704b41ec97b33622e4b1afaebab6124767f1cd84b2ee6",
  },
  {
    file: "supabase/migrations/20261013115605_harden_sicoob_budget_authority.sql",
    sha256: "0d19bd952c97dd5482f9e4dc4c8656812a868845a2957f07464f406af257053b",
  },
  {
    file: "supabase/migrations/20261013120512_fix_quote_governance_writers_and_freeze_content.sql",
    sha256: "4bc1b931436c5ee412f07d45878a22912f4f79e80136129f75924d9641507e3f",
  },
  {
    file: "supabase/migrations/20261013123000_preserve_atomic_quote_save_under_governance.sql",
    sha256: "0d41715a7eb8e77ff4406ce640647bc2687ab8ca3e2e6d0468e72ca1a8c0f3d0",
  },
  {
    file: "supabase/migrations/20261013150000_catalog_marketing_taxonomy.sql",
    sha256: "5aa4ea56e3a72c0be06d0942a679b075b0d46229fff1f172e1fac8fbf2ba7306",
  },
  {
    file: "supabase/migrations/20261014113000_raise_postgrest_schema_cache_timeout.sql",
    sha256: "a36ad6e9c5fee9a910453dbf1c6fb0729c6126cfef10570a4c08b8af50bd53b3",
  },
  {
    file: "supabase/migrations/20261014121500_separate_postgrest_cache_and_request_timeouts.sql",
    sha256: "5f12ed1add8ca141b9a6568951571439c13c765817d85910dba21d2524d1a289",
  },
  {
    file: "supabase/migrations/20261014124500_canonicalize_quote_insert_timestamps.sql",
    sha256: "5a6aa6ee442f351ea470d5eb6d1652077764f5716848e75bd33820f0e57c06e4",
  },
  {
    file: "supabase/migrations/20261014151000_harden_catalog_marketing_authorship.sql",
    sha256: "f34673b492a9d222c955bed53d396121473fdbd1a32dba2e3fde3f3041f96803",
  },
  {
    file: "supabase/migrations/20261015102000_fix_pg_net_recycled_request_ids.sql",
    sha256: "ef148dedbf709e27899d16c2e1bf3a1f67803d314f582d84bc332b2d001b668b",
  },
  {
    file: "supabase/migrations/20261015230500_reconcile_search_analytics_telemetry.sql",
    sha256: "df24ac086477a0672a305a7eca6a08603e1594faf870053a25c6ba5271d31f75",
  },
  {
    file: "supabase/migrations/20261015233500_restrict_search_analytics_grants.sql",
    sha256: "f2f495fca56a53597fa5d9f0aa63c0f47a7ecb05679453b7093abf2ffba99f04",
  },
  {
    file: "supabase/migrations/20261015235000_consolidate_search_analytics_select_policy.sql",
    sha256: "69848af7469db6e9fd360afea19db08ecf2dfdf45e83c3be10402c04502a5757",
  },
  {
    file: "supabase/migrations/20261015235500_search_analytics_legacy_insert_compatibility.sql",
    sha256: "715570bc8424a073e6fb8d78bf7e4f364bb89c46f354241d2ef359fa91e5b3a4",
  },
  {
    file: "supabase/migrations/20261016000000_assert_search_analytics_contract.sql",
    sha256: "1fe51b07889b172928733519a16c773f7e999ed079e4c389dc82168fbcb4f3bb",
  },
  {
    file: "supabase/migrations/20261016160000_validate_search_analytics_payload.sql",
    sha256: "0639403595cecd401567fcf6085d8d0189f3dbf8f689b71e5b4d1a6ac2d2411f",
  },
  {
    file: "supabase/migrations/20261016163000_harden_ai_usage_quotas.sql",
    sha256: "260d73e61838ad51396d575a63ca831a9f15cafea2ed0a2d3e3f2cbc1a37bcb8",
  },
  {
    file: "supabase/migrations/20261016170000_restore_public_favorite_shares.sql",
    sha256: "e25bc419658cf591823453e31bc9934c88b91b566e389e2da65ecf9d8fe15cba",
  },
  {
    file: "supabase/migrations/20261016171500_secure_public_favorite_share_rpc.sql",
    sha256: "451fa0638a1b268e30f1964d062dd848c5e261879049d70b5b6ed27f4f743199",
  },
  {
    file: "supabase/migrations/20261016172000_minimize_public_favorite_share_payload.sql",
    sha256: "08fc596029513f8114eb470d00f05267423e26243f80c9619a833fa64b64b449",
  },
  {
    file: "supabase/migrations/20261016173000_remove_redundant_pa_budget_select_policy.sql",
    sha256: "ae37ac710e0e67d8f4d358fa1209d19afb4204fe157bba685228a843f32d11f1",
  },
  {
    file: "supabase/migrations/20261022120000_add_public_favorites_to_security_definer_allowlist.sql",
    sha256: "87bf1a8d5bb689f202a4ff77968c6f8820cfbfe5fffdff5d9c16c439a611bf54",
  },
  {
    file: "supabase/migrations/20261022230000_repair_migration_ledger_and_harden_search_path.sql",
    sha256: "b7b603513980448ddce917e00aa962519f392773cd1e7498782ef3f63e19f7a8",
  },
  {
    file: "supabase/migrations/20261029200521_harden_singular_quote_notification_recipients.sql",
    sha256: "cd0ad2355bcbb3c07008d4375bb062edccd9495cd7be9e6c895d32d811685ec1",
  },
  {
    file: "supabase/migrations/20261029213000_secure_webhook_dispatcher_callers.sql",
    sha256: "d2afc37781798529ae7549516b5ffa72501f82c532a515e60620c98fe2141824",
  },
  {
    file: "supabase/migrations/20261030210000_require_active_actor_for_quote_status_retry.sql",
    sha256: "a5a52ee6c86b0dd145ce0ca6e5c074ce176e4b6fb42dab6df2fb1484367b1cfe",
  },
  {
    file: "supabase/migrations/20261031041308_restore_pa_budget_buyer_select_scope.sql",
    sha256: "fcabbae5279c4c494c2d24db97a638529ab272bfe94b2636d78991730a02d668",
  },
  {
    file: "supabase/migrations/20261031042808_secure_public_favorite_reactions_access.sql",
    sha256: "19697e5e6df3f80b86195de4574123233b0afa2b64d4688e679011c1bf58be17",
  },
  {
    file: "supabase/migrations/20261031204500_webhook_endpoint_metrics_atomic.sql",
    sha256: "272bc3e6e90786545b1ac76acba95deb4f5664080c45f07070bf3845e868746a",
  },
  {
    file: "supabase/migrations/20261106200300_restrict_proposals_delete_scope.sql",
    sha256: "c9ed6a8c27fc27159601b1fba713a30b03150eeb57a21047cbb40e47dc95cd74",
  },
  {
    file: "supabase/migrations/20261107190600_harden_rpc_acl_and_fk_indexes.sql",
    sha256: "2adae9ab7cbddb74fa439e940ba95d470001091839664f760785a112848afab9",
  },
  {
    file: "supabase/migrations/20261113170000_use_semantic_admin_helper_in_favorite_policies.sql",
    sha256: "3f828b9fac8ec95fa1ad9bfd3280ffec27f96a8525a9b5f86ee4e2f36fd4f55e",
  },
  {
    file: "supabase/migrations/20261117092000_quote_price_attestation_gate.sql",
    sha256: "cf3fb76882ae43f91a44fcac5d70b655c7e6e370988c6bea223af23b73b1b8e5",
  },
  {
    file: "supabase/migrations/20261117183000_ai_quota_count_billed_interrupts.sql",
    sha256: "5e4528b380fa6d48fbe92fad8c8b68282337c2012c1202c871726ff6208a400b",
  },
  {
    file: "supabase/migrations/20261118130000_harden_storage_and_public_favorites_acl.sql",
    sha256: "46ff18f7c50bdeaa409fe4cd5d174e704653a8e5bf38dc73fc742bd2ff5ff27a",
  },
  {
    file: "supabase/migrations/20261118130100_enable_scoped_business_realtime.sql",
    sha256: "26581f4fe2c90e3e235890e26b1044304c6cdbbed4c5989e50479a07115278fe",
  },
  {
    file: "supabase/migrations/20261118130200_restore_view_invoker_and_notification_scope.sql",
    sha256: "1fc13b57d3501098ebc7e2da997082a684ffd9f9ec1000dbbb1f678247f2cda9",
  },
  {
    file: "supabase/migrations/20261118130300_harden_access_blocked_log_and_marketing_view_acl.sql",
    sha256: "d14956454248e92ef91b2e1765efbcdc41b9893969bc3be06a1c754ff121c418",
  },
  {
    file: "supabase/migrations/20261118130400_pin_custom_kit_atomically.sql",
    sha256: "5a5700002f293cb72f31c5db7c4892c48cb5667cc61d99ea133e1b99b5d758cc",
  },
  {
    file: "supabase/migrations/20261118130500_block_permissive_allow_all_policies.sql",
    sha256: "4f8d707931e376bf4363e13a2f9e93d04a4d3e1f9ca25331557ff21b254024fe",
  },
  {
    file: "supabase/migrations/20261118130600_redact_public_quote_approval_costs.sql",
    sha256: "a0a9c15ae4b985317d16b4b63fff27a31ba40945dcba30ef7abd919d49477e06",
  },
  {
    file: "supabase/migrations/20261118130700_bind_sicoob_scan_evidence_hash.sql",
    sha256: "596d96db114514037ca2c85724a19224da92341c3508c841151c9f0be3d725fd",
  },
  {
    file: "supabase/migrations/20261118150000_fix_connections_auto_test_interval_hourly.sql",
    sha256: "5dd6f2a121b197070166d84a602083ca67492f16f1e1270449534a9155604f89",
  },
  {
    file: "supabase/migrations/20261119140000_fix_compliance_rls_scan.sql",
    sha256: "52b28236e2bd1ced6c1374084eeb893c926a832db0b40df74d4bca674c56dfa6",
  },
  {
    file: "supabase/migrations/20261122120000_pa_budget_full_lifecycle.sql",
    sha256: "a95d26fb0db627f43d85db598519b9a3ea31676e0d7a7b7ef7fe9072447141d8",
  },
  {
    file: "supabase/migrations/20261122180000_schedule_scheduled_reports_worker.sql",
    sha256: "d2b173855200f8375ae392ba73ed813d708aa6cd4738263ae6d367389bb2efb9",
  },
  {
    file: "supabase/migrations/20261122210000_allow_worker_deactivate_revoked_report.sql",
    sha256: "f674e21c89f7647e66e8073ed3fa28a4e4c4d3e6a7c77beea407ecc304f8bdfa",
  },
  {
    file: "supabase/migrations/20261123090000_notify_singular_quote_decision.sql",
    sha256: "98f4eaea6b752b716fcea73cb044fef2c0a6bc1c033c4ec352db6dce72e041ac",
  },
  {
    file: "supabase/migrations/20261124142500_revoke_execute_pa_budget_triggers.sql",
    sha256: "c635314adbcdde04f8c269b105cbe558ec6c1a00698b1af38559a854e23b20b8",
  },
  {
    file: "supabase/migrations/20261125100000_notification_functions_contract.sql",
    sha256: "5975cf023451f3f9d843a04e5ff323ac1f4506517dd42ee0d08f8b20fe17f0f4",
  },
  {
    file: "supabase/migrations/20261125133000_harden_push_subscriptions_initplan.sql",
    sha256: "df5e5bbafe2a0857fa99e95819fcf73e76b2f5215f8e1eb4960486a8f72501e2",
  },
  {
    file: "supabase/migrations/20261125193000_revoke_execute_legacy_notification_helpers.sql",
    sha256: "db796e80a4dd50ec30eb997a933bf1e048e1895cb2a3ec9ed18607fb6e964110",
  },
  {
    file: "supabase/migrations/20261125230000_wrap_auth_calls_in_public_policies.sql",
    sha256: "7b3994348fcf23f474975f2200cd0d5dff508a82e264704d2aeeb7c2c784da0d",
  },
  {
    file: "supabase/migrations/20261126120000_sicoob_order_sla_lifecycle.sql",
    sha256: "54c62905da5d70afd55f11a4f7f26e9efa4e6f8a295b81bfb57248e875a1fc78",
  },
  {
    file: "supabase/migrations/20261126121000_limit_increase_decision.sql",
    sha256: "a4493155b74e7ecdab880802ec4ec9a7ddab3463aafffb350c4e4874cc458cdd",
  },
  {
    file: "supabase/migrations/20261126130000_fix_sicoob_budget_audit_consuming_statuses.sql",
    sha256: "ce0030238e7b43af27b1294a9dbf3756582987ac48d686ec90ce020867b0d609",
  },
  {
    file: "supabase/migrations/20261126140000_grant_admin_write_sicoob_centrais.sql",
    sha256: "0f6f589019a0b25b06d7d7e2d2f2f3ae3af4061504e8c926591ab85959c81e2c",
  },
  {
    file: "supabase/migrations/20261126160000_sicoob_escopo_gerente_papeis_reais.sql",
    sha256: "e112b7134112a6426d65e4a7cd1a76c9e4608b0032af98bb1ef58d05545e715a",
  },
  {
    file: "supabase/migrations/20261126170000_cooperativa_budget_ceiling.sql",
    sha256: "5a4caca1573641739212a8024eeb3f40ecd898b81c07e6b249ade2cf5066b0af",
  },
  {
    file: "supabase/migrations/20261127120000_limit_increase_requests_escopo_por_pa.sql",
    sha256: "705624daf4195c21391d63cb3aa02acb19782f8b3ec68adfb53e520509a1508b",
  },
  {
    file: "supabase/migrations/20261127150000_approval_worker_health_ignores_empty_timeouts.sql",
    sha256: "dec81f57fe2e8613e91eb3ca3c7823013d1ae8c49c1ee29c5a1f4252919694ad",
  },
  {
    file: "supabase/migrations/20261127153000_fix_approval_dispatch_response_skew.sql",
    sha256: "6082565e4a220576a0287cb4d972634d9a9e298d0dcfd64a5f03bd9d0e823332",
  },
  {
    file: "supabase/migrations/20261127190000_prune_cron_job_run_details.sql",
    sha256: "172e2ae3d128b70f90ca9f597a92e503023092c190fce60414cf42fbe3e95392",
  },
  {
    file: "supabase/migrations/20261127223000_cleanup_old_notifications_drop_before_create.sql",
    sha256: "9202328384d55c3bc71566db236159a239252bbce9019d53a17c38335d9e1f73",
  },
  {
    file: "supabase/migrations/20261129120000_push_real_para_notificacoes_de_negocio.sql",
    sha256: "b04192a43002b19c64abbb3f479edc9730f5e5151b75cdcbf5dc71ea8bcee15c",
  },
  {
    file: "supabase/migrations/20261130120000_adm40_industry_trend_window.sql",
    sha256: "254ceb6ab2909c2fcbe98134e91d09b80bb4bbe4f6d49452f3eb996954a2b2aa",
  },
  {
    file: "supabase/migrations/20261130130000_adm39_industry_recommendations.sql",
    sha256: "87ade78ea96ccad685acb45e3271b5924c70e2818b5d4df0f6b5ac48180edc1d",
  },
  {
    file: "supabase/migrations/20261130130500_adm39_policies_em_subconsulta_c44.sql",
    sha256: "6b5fcefa08753c0176d96d65ee5a8c4a9da435037a95b5c57f4ea28cf54ffa9c",
  },
  {
    file: "supabase/migrations/20261130140000_fe013_avatar_proprio.sql",
    sha256: "9867470906c3adfe271c70583d006bd351f96d64df657cbf08314f98e0c2c695",
  },
  {
    file: "supabase/migrations/20261130210000_dispatch_notification_queue.sql",
    sha256: "b0101789d2d8ccd4c8280a67c97afb7b1a565ddd9eb72e1f78c911c1375ef911",
  },
  {
    file: "supabase/migrations/20261201091000_seed_feature_flags.sql",
    sha256: "57a1edf685ccd7746aab780a9df1070673fcd624fc3f522dacdd3198bd30b129",
  },
  {
    file: "supabase/migrations/20261201125000_remover_credenciais_do_realtime.sql",
    sha256: "23db7107e966a8e3143e336ee3e2ecff86bd3b078eebb614cb6852c75310922d",
  },
  {
    file: "supabase/migrations/20261201126000_revogar_leitura_do_valor_do_segredo.sql",
    sha256: "5f7b73627f162fe132cee95b365b5d455620b74bed9267bdda183ced8174a4fd",
  },
  {
    file: "supabase/migrations/20261201210000_revogar_public_do_get_industry_top_products.sql",
    sha256: "92c25595ebd66fc8d4b73487be99040e4d14cecaa7e432385b3b46713ab56d56",
  },
  {
    file: "supabase/migrations/20261201220000_agenda_watchers_de_preco.sql",
    sha256: "6d8187fe6545f2df07ba54f1d8a097e01fa72b8da1a1a9809e0ef5c85f02030b",
  },
  {
    file: "supabase/migrations/20261201230000_pin_search_path_helpers_notificacao.sql",
    sha256: "7e3e739fa0d07a3f76566f21b249596fb9154feaf20e3d5a48372005b544d01c",
  },
  {
    file: "supabase/migrations/20261201234000_fecha_bucket_personalizacao_secundario.sql",
    sha256: "182309add69d09a3c84e5f4ce8c41f1dbb6d8f87f59ac179598f8e7aad424923",
  },
  {
    file: "supabase/migrations/20261202010000_fecha_bucket_qa_evidences.sql",
    sha256: "f66735664495fe6509fe6cae3c43ab5fd19d266d987272413ecd9bb4cafa3147",
  },
  {
    file: "supabase/migrations/20261202020000_lastro_do_atestado_de_preco.sql",
    sha256: "e772bda292407aa15ae4f4167a6070fb889220b3382ec90b6239d6d6a3b47125",
  },
  {
    file: "supabase/migrations/20261202130000_quebra_laco_notificacao_na_raiz.sql",
    sha256: "f5eaba1092acdd0defec35b06285c984b339930bb38adf568f9325abf44b5bdd",
  },
  {
    file: "supabase/migrations/20261202143000_retencao_de_alerta_em_workspace_notifications.sql",
    sha256: "981a3745c1683d0db5848320b6ee017a638640b0abd0e91bf7e8dcbd6a226cc2",
  },
  {
    file: "supabase/migrations/20261203010000_espelho_de_cadastros_externos.sql",
    sha256: "a9379fc391a7bc10e592034f33eabcb49d77451d7a85a6517bf92943299d9a39",
  },
  {
    file: "supabase/migrations/20261203030000_db20_performance_report_real_explain.sql",
    sha256: "8c604e9eae859905ffde5a6344f46121b8d319f1daeae94a430a954ab2e37b9e",
  },
  {
    file: "supabase/migrations/20261203040000_plb10_tributos_declarados_na_proposta.sql",
    sha256: "4465e0a15aa8236c0f625cfde27e5ba9114ee45c889bfe4adaf31269be968e9a",
  },
  {
    file: "supabase/migrations/20261204120000_agenda_monitor_de_erros.sql",
    sha256: "577792189bc54919cfd0d0635104acc5402e75ea8d6da94c4ab62760e39eabfe",
  },
  {
    file: "supabase/migrations/20261204142300_verificacao_acesso_por_ip_no_servidor.sql",
    sha256: "b5d2fa44eb382c623baad5408397eacdc56b5b4f0bfb1957d5ef7dd062bee614",
  },
  {
    file: "supabase/migrations/20261204143000_coerencia_de_custos_da_personalizacao.sql",
    sha256: "587bcc6edeca2947badea9793a04b4304151c4420e99995440a3bc93d17b809c",
  },
  {
    file: "supabase/migrations/20261205100000_provision_webhook_dispatcher_secret.sql",
    sha256: "6fd479ae2ff68ee7d47de19247b235409294c2bddb32da134a8bde676171f1f9",
  },
  {
    file: "supabase/migrations/20261205110000_sicoob_artwork_through_quarantine.sql",
    sha256: "84238a0b359d668ef8da08717868ffd3a6aba64d6db556ce36e360d2b3ee400b",
  },
  {
    file: "supabase/migrations/20261205180000_sic026_alcada_do_pa_na_transicao_do_orcamento.sql",
    sha256: "71b043d0f9f480c8435f66dd6ad5cdc411748b8278b073e3fa7f48a34003ef33",
  },
  {
    file: "supabase/migrations/20261206000100_desativar_ausentes_espelho_rpc.sql",
    sha256: "0b2309376190507d947057f3625d4890a060043e336cf4ab23dc34356cd77e68",
  },
  {
    file: "supabase/migrations/20261206233000_agenda_monitor_de_erros.sql",
    sha256: "8aca839ea4fcf89a1423c27fba5372591c3d7e70a4326550234df54b9c849c58",
  },
  {
    file: "supabase/migrations/20261207010000_workflows_ia_persistidos.sql",
    sha256: "96440f901a7435852aa644e98a4f5b02f05394cc0c616e0a0d8c98fd72fe79c2",
  },
  {
    file: "supabase/migrations/20261207120000_cupom_resgate_atomico.sql",
    sha256: "c14e10f950d9274df355a3444368e7e446f02f935aa016104bb590cb17f448e8",
  },
  {
    file: "supabase/migrations/20261207160000_passkeys_webauthn.sql",
    sha256: "67c3bdd42a2b5060177b9d6bd55c61a7edcec59944de074e4fad240319a3a9c4",
  },
  {
    file: "supabase/migrations/20261207170000_digest_notificacoes_produtor.sql",
    sha256: "db133222fe3520cf773a474f3aec29257a3c9281d6bf55679c5ee518a2455475",
  },
  {
    file: "supabase/migrations/20261207180000_desativar_export_queue_v3.sql",
    sha256: "a6eda41efd53cc38471f3d1a4973602bf55ccfab24924e86bc28c5562c67c14b",
  },
  {
    file: "supabase/migrations/20261207200000_desativar_seed_qa_ficticio_db33.sql",
    sha256: "b9fb54766f32ae185c904a58cb7ce33f391af363972007d38433148d9222b8b1",
  },
  {
    file: "supabase/migrations/20261207220000_calcular_status_saude_seguranca_db28.sql",
    sha256: "a0c920e04fad9c35e3cc14203aff4d39110422f826a80d773ec280a3b7ee2a62",
  },
  {
    file: "supabase/migrations/20261207240000_edg10_agenda_sync_full_bitrix.sql",
    sha256: "a0b43ac37325531e256ddf9ad5f92909d56418f18fa649fa2c0ba597832786f4",
  },
  {
    file: "supabase/migrations/20261207250000_plax02_evidencias_de_auditoria.sql",
    sha256: "cf510d9e19ddc1a825abd8ba1eb926cc28cdf88599bbcfb9fca775c309eddf67",
  },
  {
    file: "supabase/migrations/20261207260000_edg45_monitor_de_disponibilidade.sql",
    sha256: "305b15be009d458dda580ae21bae725320ba494657072816728d8239177f40d8",
  },
  {
    file: "supabase/migrations/20261207280000_qa63_alerta_de_webhooks.sql",
    sha256: "32677ef5b482f32c9bec94f959406b058348bd37a5546f3bde7737ccc33df745",
  },
  {
    file: "supabase/migrations/20261207320000_sic021_verba_pa_sem_autoalteracao.sql",
    sha256: "35f8fcd83e92d87595ab2594dcdfa9a2e3e889189f8b8c1f595ca5cd94d2a81e",
  },
  {
    file: "supabase/migrations/20261207330000_extaud1003_mfa_em_papeis_e_credenciais.sql",
    sha256: "c465887808240ab5eb759a3bc71c5427021a771a74d3fe287b83bb49a2102fcc",
  },
  {
    file: "supabase/migrations/20261207340000_db35_revoga_anon_check_webhook_delivery_health.sql",
    sha256: "d1b9a6b56883653f4ecc4ce6b8cb49bc37be863f5a5774f0f5d1ea48bf6850b1",
  },
  {
    file: "supabase/migrations/20261207360000_doc34_relatorio_mensal_republicado_sem_typo.sql",
    sha256: "46a5a2bf03c48959c2b592b39760d7c0f74962f2dcdaf58591cc4d1e284d0319",
  },
  {
    file: "supabase/migrations/20261207370000_db32_hardening_sem_regredir_notificacao.sql",
    sha256: "e0005d0dc3860461d538455e68796467d8ed1f5313a7e24726f6ba0f807858e0",
  },
  {
    file: "supabase/migrations/20261207380000_adm35_lembrete_sazonal_client_id_text.sql",
    sha256: "2ed46f30ededccf9480b35825c57ccf1269475b08079be9aaf95b13f4d8509f8",
  },
  {
    file: "supabase/migrations/20261207390000_sic021_verba_pa_trilha_por_trigger.sql",
    sha256: "f375caaaa5655072f1550167667375f4357647edd6ec1a994f04ba91815c4319",
  },
  {
    file: "supabase/migrations/20261207400000_alcada_superior_sem_ramo_aberto_a_todos.sql",
    sha256: "5438fe898657bf72e316fb010512e66d80cd3ffdbbee06b27f8c7e0863f5f79b",
  },
  {
    file: "supabase/migrations/20261207410000_fila_notificacoes_retry_vira_failed.sql",
    sha256: "5cc6ff827750e6c1152231c19069beae8602a9dff5ffdfa25ac9d726781a63a3",
  },
  {
    file: "supabase/migrations/20261207420000_fe092_teto_alcada_superior_com_virgula.sql",
    sha256: "09c60db81424dcba327c95a0d04bf903eb513e8cb294c2bf6fd7f8fcac22c92c",
  },
  {
    file: "supabase/migrations/20261207430000_extaud1001_trigger_cobre_discount_amount.sql",
    sha256: "3da21a7d512978e6965d0a3ab0b6a63ba63bb5cb00e13ee9a752d83508181215",
  },
  {
    file: "supabase/migrations/20261207440000_adm29_executor_da_fila_acl_do_enqueue.sql",
    sha256: "b5df2ef4c8e36e41979aa94d5fb97a117fad50b3d89ae4dc9751830a56c9b111",
  },
  {
    file: "supabase/migrations/20261207450000_sic046_desdobrar_consolidacao_redesenhada.sql",
    sha256: "124ff443a5917f3566ce7ab021d666aeac64eb3f98091d201f2482525184af72",
  },
  {
    file: "supabase/migrations/20261207460000_rls_initplan_das_policies_do_lote.sql",
    sha256: "e72d60408ca5e7d972081eeb2cee72d4d69745e6ba483594da73ec6bbcda4587",
  },
  {
    file: "supabase/migrations/20261209100000_test_suites_runs_registro_e_leitura_restrita.sql",
    sha256: "6a6442390762e58769f67ae322027763816d8f905037d854d891ae17caf9eab1",
  },
  {
    file: "supabase/migrations/20261209110000_qa_block_monitor_runs.sql",
    sha256: "502a0f12f652c960a4b39be64df41649ee1b7b8e5bd1ff6bf3c01c4bbc9ef21d",
  },
  {
    file: "supabase/migrations/20261209120000_qa_block_monitor_runs_initplan.sql",
    sha256: "30ff0ca583cdb7179166069043e16007e712459f50d2936aa4bbb18a9a1b5cdf",
  },
  {
    file: "supabase/migrations/20261209133000_edg29_observacao_na_aprovacao_publica.sql",
    sha256: "5c5a0eb158ccf291e4f172badc24850759d0cce99023b31d497468df3bf955f1",
  },
  {
    file: "supabase/migrations/20261209140000_hub_notificacoes_canais_e_modelos.sql",
    sha256: "54d8b3f4056555a6dfc0222bc4832afcda1c98c9f209e51d4476f6dfdcbc8136",
  },
  {
    file: "supabase/migrations/20261209150000_webhook_configs_destinos_de_notificacao.sql",
    sha256: "662da93edccbab704f413e8f54e265eef4f31031efe82e37beb58b353b99e23f",
  },
  {
    file: "supabase/migrations/20261209160000_component_media_capa_unica_e_indices.sql",
    sha256: "a5569906a4472d66dfdc00751b1eb1f60ca686b74cd1a24ecc6a9b9e08f0cc27",
  },
  {
    file: "supabase/migrations/20261209180000_seller_bitrix_map_vinculo_vendedor_crm.sql",
    sha256: "2b0bf3ff80edec1b7f0f84b94af889b1b812eb5ab0a001223403a38b6d36d10d",
  },
  {
    file: "supabase/migrations/20261209220000_reconciliacao_estrutura_legada_policy_sem_funcao.sql",
    sha256: "d9692502a4cd9ad753adbad2c893bb46853d697b74d9bc9a52d740091f4718a7",
  },
  {
    file: "supabase/migrations/20261209230000_redeem_coupon_revoga_execute_de_public.sql",
    sha256: "241a7672f3a8715f0c9bb5fd7d96b181f4d33949b81f9a27d8059c2f417dac45",
  },
  {
    file: "supabase/migrations/20261209240000_webauthn_challenges_rls.sql",
    sha256: "c057b1263635336512c361563d57dbbf51066d7b59288be4cafbc34d32729e2f",
  },
  {
    file: "supabase/migrations/20261209250000_revoke_execute_em_funcoes_de_trigger.sql",
    sha256: "3e92f2503b31fab3033de3ff8c73600247bb9dd76f897cc622e4d4605ffda283",
  },
  {
    file: "supabase/migrations/20261209260000_expurgo_cache_insights_ia.sql",
    sha256: "22599e4259000186e9d5726ba5046584f3b4193b17e2392f46139fc2a29f4dbd",
  },
  {
    file: "supabase/migrations/20261209280000_plb09_seed_tabela_frete_configuravel.sql",
    sha256: "051bcd9cb16c38f3958d75608e137ce4f5dd2542dd574b12c220c53e2147c809",
  },
  {
    file: "supabase/migrations/20261209290000_plb09_freight_table_leitura_cooperado.sql",
    sha256: "36e153aef0d617830e131402c33197b90ffb99780af7eff220d9f28e316f6825",
  },
  {
    file: "supabase/migrations/20261210120000_plb27_ocorrencias_de_pedido.sql",
    sha256: "0e04b9ab6dc33651862e95a78cec90e6593dc011b6e87b34d25c6a131c69e0e7",
  },
  {
    file: "supabase/migrations/20261211080000_plb13_campanha_institucional.sql",
    sha256: "f3115bea04a6e5cc6f2252a524ac4b8b94dee8e9e69884faf3ad8192ef1a6dcf",
  },
  {
    file: "supabase/migrations/20261211120000_plb19_competencia_marca.sql",
    sha256: "58d6442679a01ffb659bb552cc4c0025d336bb4c1ca95e97d61569c409d03963",
  },
  {
    file: "supabase/migrations/20261211130000_plb23_distribuicao_manual_destino.sql",
    sha256: "ced03647dfc724908760f29222a32f8b606a245efe0bf74b03e0e93ecd8695cf",
  },
  {
    file: "supabase/migrations/20261212010000_edg12_cor_vendedor_e_reenvio_automatico.sql",
    sha256: "f517a0056678aecc9efd71a75467d6fe0f4790fdfe09f9a9ea1ff6c1767cc080",
  },
  {
    file: "supabase/migrations/20261212020000_edg12_cron_retry_bitrix.sql",
    sha256: "eec3f03e87198d3ccb088b87805691f4eabc5888040c5a8113316f13aee2df7b",
  },
  {
    file: "supabase/migrations/20261212030000_edg17_roteador_webhooks_entrada.sql",
    sha256: "4801b41f6eb2efb716f25663abba1043a35dcbf12bcc9c5f5237edc7c1d4a301",
  },
  {
    file: "supabase/migrations/20261212170000_doc05_bloqueio_emissao_token_por_ip.sql",
    sha256: "efa00ec61c6d8dcbec3061b1547ee353a988329e2d91080ff182063677271c8f",
  },
  {
    file: "supabase/migrations/20261212200000_plb40_sicoob_order_comments.sql",
    sha256: "3e262f8e25fa370486d848e08074f960927d15550d7305ef00f33cbab8b22934",
  },
  {
    file: "supabase/migrations/20261212230000_plb18_art_item_version_approval.sql",
    sha256: "e0e288eeed8e231a89dfa8a2ee9b94f830f9784102c8d24c32007430798cb0f6",
  },
  {
    file: "supabase/migrations/20261212240000_plb43_conciliacao_tripla.sql",
    sha256: "583d155556f7e2f40e59b3cdb65498410a77a12a7ea94d33391d7859f9f09397",
  },
  {
    file: "supabase/migrations/20261212250000_sic051_idempotencia_edicao_orcamento.sql",
    sha256: "93cf53cb660b4529d00116357f7d93dc3867ef6a4ca1b918b1675ed435a883f8",
  },
  {
    file: "supabase/migrations/20261212260000_sic051_rpc_edicao_idempotente.sql",
    sha256: "3e925ae6014d5209f78c467e157fbb2e6a074fb450e4cdf5bf30d51a8cd168fd",
  },
  {
    file: "supabase/migrations/20261212270000_guardas_c44_c50_policies.sql",
    sha256: "5c69ef3da9ecd306317f1b08ac57b8e76a5fabea84e2896761d81cfeb40d74ad",
  },
  {
    file: "supabase/migrations/20261212280000_c44_entity_versions_policies.sql",
    sha256: "38992e074bacb0a7686d1afe38a793aa2cbd8c0fecc5cacbaacf6efcf457672a",
  },
  {
    file: "supabase/migrations/20261212290000_plb43_conciliacao_tripla_status_en.sql",
    sha256: "0e74ece2b5b994c3d307e70acf830ade418938a60afd23a8596423b2d10f43ab",
  },
  {
    file: "supabase/migrations/20261212310000_kit_share_snapshot.sql",
    sha256: "ea0a8d5f2473534b5ed4a965593f87b7fe7ffca401bcad0dcdb2450bb437c426",
  },
  {
    file: "supabase/migrations/20261213010000_sic026_alcada_no_orcamento.sql",
    sha256: "b04c7dcdc1780f785aedb821c30fe3c91b33da395ff0e31e38a3021fe77ce63f",
  },
  {
    file: "supabase/migrations/20261213020000_audit_log_partitions_rls_initplan.sql",
    sha256: "f7dba5c593accbd025b2cd0645fe6cd0c23a47ce19168effa227f548c69a1e4d",
  },
  {
    file: "supabase/migrations/20261213030000_plb13_campanha_no_orcamento.sql",
    sha256: "509bb1939751d84019ca0a1612fa782484ff246f1229365d9d2dc8ec7d5d3cc9",
  },
  {
    file: "supabase/migrations/20261213040000_edg29_observacao_e_vendedor_na_projecao_publica.sql",
    sha256: "70d29a22066b086b042b64bfabf9f1d77c00afc9804393e0c7cca31c45fb508a",
  },
  {
    file: "supabase/migrations/20261213050000_db25_quote_items_no_realtime.sql",
    sha256: "7f023ff2ed2fa41c823560b2a7322a90cea9e7482c3d9420197875c757f98de4",
  },
  {
    file: "supabase/migrations/20261213060000_db25_hardening_realtime_mede_exposicao.sql",
    sha256: "b08faaaa5b3d7b761ac1fa43682f054fc944ff78d54725ea8e3e225c7fe02c94",
  },
  {
    file: "supabase/migrations/20261213110000_revoke_execute_art_brand_incident_security_definer.sql",
    sha256: "91185b438a188c88a5714b08317e67e06f3cdc606d164dffb07fe98bc9c4f906",
  },
  {
    file: "supabase/migrations/20261213130000_plb27_baixa_ocorrencia_por_item.sql",
    sha256: "4a7ca95ba0742a041d05b7885be5fc4e2ac7d0d2d51099294ec9909190f47289",
  },
  {
    file: "supabase/migrations/20261213160000_sic026_unificar_alcada_do_orcamento.sql",
    sha256: "69e72207ddd5514c2df5c7a1c6b1c740f8b67841d1a551c60d20ca05b3067e8b",
  },
  {
    file: "supabase/migrations/20261213170000_plb18_arte_por_item.sql",
    sha256: "f9dd63b400c9521a165aa9f7ec7b2d3a9f259ed602397c1fce9a7af5661f7b5f",
  },
  {
    file: "supabase/migrations/20261213180000_adm03_newsletter_captacao.sql",
    sha256: "d91d9aea964835482ec6af777c02750f55d010d3f1a6416500f32664b0d0fa6a",
  },
  {
    file: "supabase/migrations/20261215190000_var020_vinculo_ativo_nos_gates.sql",
    sha256: "c5638d715ab1fa1426039e55790119aa37f6b94c5f810c19357967babcff2a0e",
  },
  {
    file: "supabase/migrations/20261216210000_db12_rotacao_chave_evidencia_e_travas_legadas.sql",
    sha256: "4b3caa5cf11785afcdc02cca108699fcaae0bfe215213458b66db187d4a8d5b8",
  },
  {
    file: "supabase/migrations/20261216230000_plc35_alertas_operacionais.sql",
    sha256: "564dde410df8c3283c420a8de64859819a2dcd85ca00aa3f641e85495fb8ea10",
  },
  {
    file: "supabase/migrations/20261218130000_fix_generate_secure_token_extensions.sql",
    sha256: "88781f1f6bebb95a0efdb62af41bcad76f7dff77856a3698e6bbe618569b3c88",
  },
  {
    file: "supabase/migrations/20261218140000_ext_aud10_09_competencia_fuso_brasilia.sql",
    sha256: "dae0ced5edd1803dbe10715f34bb5757606489eac7735e57d283e0ef24f8dfee",
  },
  {
    file: "supabase/migrations/20261218150000_sic054_aprovacao_singular_servidor.sql",
    sha256: "b6de983a34870c151fdfcdee4880f714ce84976e9605bad88a8ef9902f916ded",
  },
  {
    file: "supabase/migrations/20261218160000_a05_delegacao_leitura_pedido.sql",
    sha256: "7bd4e544fc5302a07a18180aa4ef48bffdb36f1504a1516639036d13b883c898",
  },
  {
    file: "supabase/migrations/20261218170000_f01_verba_move_order_sem_cliente.sql",
    sha256: "e3164b9107e9a5b1a7cd19a793b8a73ff3b16fda10fb8280cd467c3640facc1b",
  },
  {
    file: "supabase/migrations/20261218180000_aud10_06_storage_personalization_upload.sql",
    sha256: "81eb5e2aceabaee6aee2c03e956fef70bfc33fcb2deb85200de8c0cf458a1c50",
  },
  {
    file: "supabase/migrations/20261218190000_a07_reset_senha_insert_anon.sql",
    sha256: "5bbcf4541ac4b6210674c9ff9e8e7aee7bd9979d0af9ce6d11a9c5e5803cd416",
  },
  {
    file: "supabase/migrations/20261218200000_plb10_tributos_no_salvamento_atomico.sql",
    sha256: "5a64e8eda54c2b68dd471e84889cf88359d997182ae3909dbf9a9178ae476638",
  },
  {
    file: "supabase/migrations/20261218210000_sic026_alcada_compatibilidade_texto.sql",
    sha256: "e31418c1a3ef8bb0319696190f2d7b7bad95a41a1d23044411396ad3ac0ca2c5",
  },
  {
    file: "supabase/migrations/20261218220000_plb27_baixa_ocorrencia_reenvio.sql",
    sha256: "b24b563e9c7962d3add9b7a59842d19f5738c7c5c37154a9db8f0842eda74f36",
  },
  {
    file: "supabase/migrations/20261218230000_whatsapp_provedor_zapp_web_v2.sql",
    sha256: "981a89855744cabf9d465c80a95eb67a4d3462e5272b4aae3830c95ba7d494f1",
  },
  {
    file: "supabase/migrations/20261219000000_plb40_restaura_escopo_do_insert_de_comentario.sql",
    sha256: "caedeace52486bbda75ae11bbba290a05f5004df0547ad6efda92b4d199c14a4",
  },
  {
    file: "supabase/migrations/20261219010000_plb18_plb40_auth_uid_por_linha_nas_policies.sql",
    sha256: "ac8974f2cd0fc4ae19dc482840f2dc873d4921f3c64c49c588d025d2e653f336",
  },
  {
    file: "supabase/migrations/20261219020000_plb13_campanha_volta_ao_salvamento_atomico.sql",
    sha256: "30c6bfb1063d87feb9a28409647a14b491d096499d5200d943f4bfdc040e5080",
  },
  {
    file: "supabase/migrations/20261219030000_sic054_aval_da_singular_fora_do_proprio_pa.sql",
    sha256: "1381c4d510c139ca96240debb9abb73f4860f4c422702ee970078fd89f087733",
  },
  {
    file: "supabase/migrations/20261219040000_pla_t056_verba_mensal_do_pa_no_servidor.sql",
    sha256: "6a17d23b8b72296fdd9bcd9ea71b03a61345fc5809d977c947e8385401e763f1",
  },
  {
    file: "supabase/migrations/20261221120000_plc42_crm_nativo_substitui_bitrix24.sql",
    sha256: "32f775704c6e095bfcd2f9764299425d4d159b9b7b9341a4e850229a46efc84e",
  },
  {
    file: "supabase/migrations/20261221150000_plc43_remove_colunas_bitrix_de_quotes.sql",
    sha256: "51df96fda10291217cff2cd0ee4f3db7ecb319d91694668b0e7ea14acc7dda1f",
  },
  {
    file: "supabase/migrations/20261222040000_rls_backup_bitrix_deny_all.sql",
    sha256: "693497731e454b3808fa0ab320d73e9fe16559577880b5a8f8c1d9bcc3521a8a",
  },
  {
    file: "supabase/migrations/20261222203000_sic056_expiracao_automatica_orcamento.sql",
    sha256: "281daff84e10230e6381358364aacfe711404f1de41f62b0b45613849dad1fee",
  },
  {
    file: "supabase/migrations/20261222210000_sic002_papel_central.sql",
    sha256: "184885e24bc7320ab25316673eff0fd652dc92b9287922d17d52e41cd112b3e5",
  },
  {
    file: "supabase/migrations/20261223100000_var102_crons_watchers_e_filas_rede_seguranca.sql",
    sha256: "7e918bfdc3e4e07854fb6be2959fdb171b48da12e4dd9c9a7ab18a167eca17e1",
  },
  {
    file: "supabase/migrations/20261223110000_db32_crons_hardening_em_producao.sql",
    sha256: "613dc0031fd778cbe300b675602ce34261a447ff7665efcb2e5ef1bd0a6f0599",
  },
  {
    file: "supabase/migrations/20261223120000_var162_realtime_chaves_mcp.sql",
    sha256: "73b24c97354b8a160b45d19a60a3aa11389778929182f8212304d9eb099cf4d0",
  },
  {
    file: "supabase/migrations/20261224190000_cria_tabela_local_products.sql",
    sha256: "75c2b3985a1ac4c255b598cacfc850fb10112c774e2a76785191520687d46518",
  },
];
const APPROVAL_WORKER_STRUCTURE_SAFE_SQL = `(
  NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.sicoob_approval_worker_dispatches'::regclass
      AND conname = 'sicoob_approval_worker_dispatches_request_id_key'
      AND contype = 'u'
  )
  AND EXISTS (
    SELECT 1
    FROM pg_index i
    JOIN pg_class idx ON idx.oid = i.indexrelid
    WHERE i.indrelid = 'public.sicoob_approval_worker_dispatches'::regclass
      AND idx.relname = 'idx_sicoob_approval_worker_queued_request'
      AND i.indisvalid
      AND i.indpred IS NOT NULL
      AND pg_get_expr(i.indpred, i.indrelid) = '(state = ''queued''::text)'
      AND pg_get_indexdef(i.indexrelid) LIKE '%(request_id, requested_at DESC)%'
  )
)`;

const APPROVAL_WORKER_MONITOR_SAFE_SQL = `COALESCE((
  SELECT p.prosecdef
    AND p.proconfig @> ARRAY['search_path=pg_catalog, public, net']::text[]
    AND NOT has_function_privilege('anon', p.oid, 'EXECUTE')
    AND NOT has_function_privilege('authenticated', p.oid, 'EXECUTE')
    AND has_function_privilege('service_role', p.oid, 'EXECUTE')
    AND EXISTS (
      SELECT 1 FROM pg_index i
      JOIN pg_class idx ON idx.oid = i.indexrelid
      WHERE i.indrelid = 'public.sicoob_approval_worker_dispatches'::regclass
        AND idx.relname = 'idx_sicoob_approval_worker_queued_request'
        AND pg_get_indexdef(i.indexrelid) LIKE '%(request_id, requested_at DESC)%'
    )
  FROM pg_proc p
  WHERE p.oid = to_regprocedure('public.monitor_sicoob_approval_worker()')
), false)`;

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

// Remove comentários, literais e corpos dollar-quoted para inspecionar só os
// statements de nível superior: o lote management-api executa tudo numa única
// transação, então qualquer controle transacional na migration (incluindo as
// formas estendidas END, ABORT, START TRANSACTION e COMMIT WORK/AND CHAIN ou o
// comando no meio de uma linha) quebraria a promessa de aplicação atômica.
function stripNonCode(sql) {
  let result = "";
  let index = 0;
  while (index < sql.length) {
    const char = sql[index];
    const pair = sql.slice(index, index + 2);
    if (pair === "--") {
      const next = sql.indexOf("\n", index);
      index = next < 0 ? sql.length : next + 1;
      continue;
    }
    if (pair === "/*") {
      const end = sql.indexOf("*/", index + 2);
      index = end < 0 ? sql.length : end + 2;
      continue;
    }
    if (char === "'" || char === '"') {
      const quote = char;
      // Strings E'...'/e'...' usam barra invertida como escape (inclusive \' e
      // \\): sem isso, uma aspas escapada fecha a string antes da hora e o
      // restante do arquivo (incluindo um BEGIN/COMMIT real) é tratado como
      // conteúdo de string e desaparece da verificação.
      const isEscapeString = quote === "'"
        && /[Ee]/.test(sql[index - 1] ?? "")
        && !/[A-Za-z0-9_$]/.test(sql[index - 2] ?? " ");
      index += 1;
      while (index < sql.length) {
        if (isEscapeString && sql[index] === "\\") { index += 2; continue; }
        if (sql[index] === quote) {
          if (sql[index + 1] === quote) { index += 2; continue; }
          index += 1;
          break;
        }
        index += 1;
      }
      continue;
    }
    const dollarTag = sql.slice(index).match(/^\$[A-Za-z_]*[A-Za-z0-9_]*\$/);
    if (dollarTag) {
      const tag = dollarTag[0];
      const end = sql.indexOf(tag, index + tag.length);
      index = end < 0 ? sql.length : end + tag.length;
      continue;
    }
    result += char;
    index += 1;
  }
  return result;
}

export function hasTransactionControl(sql) {
  return stripNonCode(sql).split(";").some((statement) => {
    const head = statement.trimStart().toUpperCase();
    if (/^(BEGIN|START\s+TRANSACTION|COMMIT|ROLLBACK|ABORT)\b/.test(head)) return true;
    // END como comando (abreviação de COMMIT): END, END WORK, END TRANSACTION,
    // END AND [NO] CHAIN — só pode aparecer solto no nível superior.
    return /^END(\s+(WORK|TRANSACTION|AND|NO|CHAIN)\b)*\s*$/.test(head);
  });
}

function parseTarget(target) {
  const filename = basename(target.file);
  const separator = filename.indexOf("_");
  const version = filename.slice(0, separator);
  const name = filename.slice(separator + 1, -4);
  if (!filename.endsWith(".sql") || !/^\d{14}$/.test(version) || !/^[a-z0-9_]+$/.test(name)) {
    throw new Error(`Nome de migration inválido: ${filename}`);
  }
  const sql = readFileSync(join(ROOT, target.file), "utf8").replace(/^\uFEFF/, "");
  const actualHash = sha256(sql);
  if (actualHash !== target.sha256) {
    throw new Error(`Hash não autorizado para ${filename}: ${actualHash}`);
  }
  if (hasTransactionControl(sql) || /\bCONCURRENTLY\b/i.test(sql)) {
    throw new Error(`${filename} contém controle transacional incompatível com aplicação atômica.`);
  }
  return { ...target, version, name, sql };
}

export function loadAuthorizedTargets() {
  return TARGETS.map(parseTarget);
}

function validateEnvironment(connectionString) {
  if (!connectionString) throw new Error("SUPABASE_DB_URL não definida.");
  const parsed = new URL(connectionString);
  const directHost = `db.${PROJECT_REF}.supabase.co`;
  const isDirect = parsed.hostname === directHost && parsed.username === "postgres";
  const isSessionPooler = parsed.hostname.endsWith(".pooler.supabase.com")
    && decodeURIComponent(parsed.username) === `postgres.${PROJECT_REF}`;
  const sslModes = parsed.searchParams.getAll("sslmode");
  const conflictingSslParameters = ["ssl", "sslrootcert", "sslcert", "sslkey"]
    .filter((parameter) => parsed.searchParams.has(parameter));
  if (!new Set(["postgres:", "postgresql:"]).has(parsed.protocol)
      || (!isDirect && !isSessionPooler)
      || parsed.port !== "5432"
      || parsed.pathname !== "/postgres"
      || sslModes.length > 1
      || (sslModes[0] && !new Set(["require", "verify-full"]).has(sslModes[0]))
      || conflictingSslParameters.length > 0) {
    throw new Error(
      `SUPABASE_DB_URL deve apontar ao projeto ${PROJECT_REF}, banco postgres, porta 5432 e TLS verificado.`,
    );
  }
  // A conexão efetiva sempre usa validação completa do certificado, mesmo se
  // o secret legado omitir sslmode ou declarar apenas `require`.
  parsed.searchParams.set("sslmode", "verify-full");
  return parsed.toString();
}

function validateGitHubRef() {
  if (process.env.GITHUB_ACTIONS === "true" && process.env.GITHUB_REF !== "refs/heads/main") {
    throw new Error("No GitHub Actions, migrations só podem ser aplicadas a partir de refs/heads/main.");
  }
}

function dollarQuote(value, label) {
  let suffix = 0;
  let delimiter;
  do {
    delimiter = `$sicoob_${label}${suffix || ""}$`;
    suffix += 1;
  } while (value.includes(delimiter));
  return `${delimiter}${value}${delimiter}`;
}

function latestDefiner(targets, functionName) {
  const declarations = [
    `CREATE OR REPLACE FUNCTION public.${functionName}(`,
    `CREATE FUNCTION public.${functionName}(`,
  ];
  // A allowlist nao esta em ordem cronologica (migrations historicas entram no fim,
  // para reconciliacao), entao a definicao vigente e a de maior version -- nunca a
  // ultima posicao do array.
  return targets
    .filter((target) => declarations.some((declaration) => target.sql.includes(declaration)))
    .sort((left, right) => right.version.localeCompare(left.version))[0];
}

// O corpo esperado do monitor é a função original (20260922225500) com todos os
// patches aplicados depois dela, em ordem cronológica: a correlação/timeout de
// 20261015102000, a janela de resposta de 20261127153000 e a agregacao de saude de
// 20261127150000, que so conta timeout como falha quando ha entrega pendente. O patch substitui os
// blocos antigos pelos novos; derivá-los em Node evita guardar o corpo copiado
// e mantém a validação por igualdade total (hash).
const MONITOR_PATCHES = [
  "20261015102000_fix_pg_net_recycled_request_ids.sql",
  "20261127153000_fix_approval_dispatch_response_skew.sql",
  "20261127150000_approval_worker_health_ignores_empty_timeouts.sql",
];

export function approvalWorkerMonitorBody() {
  // A base é sempre a declaração original: as migrations seguintes só carregam
  // patches (blocos $old_$/$new_$), não uma definição completa da função.
  const base = readFileSync(join(ROOT, "supabase/migrations/20260922225500_monitor_sicoob_approval_worker.sql"), "utf8");
  const patches = MONITOR_PATCHES.map((file) => readFileSync(join(ROOT, "supabase/migrations", file), "utf8"));
  const findBlock = (sql, marker) => {
    const labelIndex = sql.indexOf(`:= $${marker}$`);
    if (labelIndex < 0) throw new Error(`Bloco $${marker}$ não encontrado no patch do monitor.`);
    return sql.slice(labelIndex + `:= $${marker}$`.length, sql.indexOf(`$${marker}$;`, labelIndex));
  };
  const apply = (patch, source, marker) => {
    const oldBlock = findBlock(patch, `old_${marker}`);
    const newBlock = findBlock(patch, `new_${marker}`);
    const replaced = source.replace(oldBlock, newBlock);
    if (replaced === source) throw new Error(`Patch ${marker} não encontrado no corpo do monitor.`);
    return replaced;
  };
  return patches.reduce((body, patch) => {
    let atual = body;
    // Cada patch declara seus marcadores como blocos $old_<nome>$; descobrir a
    // lista no proprio SQL evita manter um catalogo aqui a cada correcao nova.
    const markers = [...patch.matchAll(/:= \$old_([a-z_]+)\$/g)].map((m) => m[1]);
    for (const marker of markers) {
      // Patch mais recente já pode ter substituído o bloco: nesse caso ele é pulado.
      if (!patch.includes(`$old_${marker}$`)) continue;
      try {
        atual = apply(patch, atual, marker);
      } catch {
        if (!atual.includes(findBlock(patch, `new_${marker}`))) throw new Error(`Patch ${marker} não aplicável ao corpo do monitor.`);
      }
    }
    return atual;
  }, extractFunctionBody(base, "monitor_sicoob_approval_worker"));
}

function extractFunctionBody(sql, functionName) {
  const declarations = [
    `CREATE OR REPLACE FUNCTION public.${functionName}(`,
    `CREATE FUNCTION public.${functionName}(`,
  ];
  const declarationIndex = declarations
    .map((declaration) => sql.indexOf(declaration))
    .filter((index) => index >= 0)
    .sort((left, right) => left - right)[0] ?? -1;
  const delimiter = "AS $function$";
  const start = sql.indexOf(delimiter, declarationIndex);
  const bodyStart = start + delimiter.length;
  const end = sql.indexOf("$function$;", bodyStart);
  if (declarationIndex < 0 || start < 0 || end < 0) {
    throw new Error(`Corpo autorizado não encontrado para public.${functionName}.`);
  }
  return sql.slice(bodyStart, end).trim();
}

async function readApplied(client, targets) {
  const versions = targets.map((target) => target.version);
  const { rows } = await client.query(
    `SELECT version, name, statements
       FROM supabase_migrations.schema_migrations
      WHERE version = ANY($1::text[])
      ORDER BY version`,
    [versions],
  );
  return new Map(rows.map((row) => [row.version, row]));
}

export function validateLedger(targets, applied) {
  for (const target of targets) {
    const row = applied.get(target.version);
    if (!row) continue;
    if (row.name !== target.name) {
      throw new Error(`Nome divergente no ledger para ${target.version}: ${row.name}.`);
    }
    if (!Array.isArray(row.statements)) {
      throw new Error(`Statements ausentes no ledger para ${target.version}.`);
    }
    const hashMarker = row.statements.length === 1
      ? LEDGER_HASH_MARKER.exec(row.statements[0].trim())
      : null;
    if (hashMarker) {
      if (hashMarker[1] !== target.sha256) {
        throw new Error(`Conteúdo divergente no ledger para ${target.version}.`);
      }
      continue;
    }
    const remoteSql = row.statements.map((statement) => statement.trim().replace(/;\s*$/, "")).join(";\n");
    const remoteHash = sha256(normalizedSql(remoteSql));
    const localHash = sha256(normalizedSql(target.sql));
    if (remoteHash !== localHash) {
      throw new Error(`Conteúdo divergente no ledger para ${target.version}.`);
    }
  }
}

// A-028: o replay de 004 devolve a funcao ao contrato de producao (VOID, SECURITY DEFINER,
// search_path fixo, EXECUTE so para service_role). Aqui o pos-deploy confirma esse contrato
// no banco, em vez de aceitar apenas a linha do ledger.
async function validateNotificationFunctionContract(client) {
  const { rows } = await client.query(`
    SELECT
      to_regprocedure('public.cleanup_old_notifications()') IS NOT NULL AS funcao_existe,
      COALESCE((SELECT p.prorettype = 'void'::regtype FROM pg_proc p
        WHERE p.oid = to_regprocedure('public.cleanup_old_notifications()')), false) AS retorna_void,
      COALESCE((SELECT p.prosecdef FROM pg_proc p
        WHERE p.oid = to_regprocedure('public.cleanup_old_notifications()')), false) AS security_definer,
      COALESCE((SELECT p.proconfig @> ARRAY['search_path=public']::text[] FROM pg_proc p
        WHERE p.oid = to_regprocedure('public.cleanup_old_notifications()')), false) AS search_path_fixo,
      has_function_privilege('anon', 'public.cleanup_old_notifications()', 'EXECUTE') AS anon_executa,
      has_function_privilege('authenticated', 'public.cleanup_old_notifications()', 'EXECUTE') AS authenticated_executa,
      has_function_privilege('service_role', 'public.cleanup_old_notifications()', 'EXECUTE') AS service_role_executa
  `);
  const encontrado = rows[0];
  const falhas = [];
  if (!encontrado.funcao_existe) falhas.push("funcao ausente");
  if (!encontrado.retorna_void) falhas.push("nao retorna void");
  if (!encontrado.security_definer) falhas.push("nao e security definer");
  if (!encontrado.search_path_fixo) falhas.push("search_path nao fixo em public");
  if (encontrado.anon_executa) falhas.push("anon pode executar");
  if (encontrado.authenticated_executa) falhas.push("authenticated pode executar");
  if (!encontrado.service_role_executa) falhas.push("service_role nao pode executar");
  if (falhas.length) {
    throw new Error(`Contrato de cleanup_old_notifications violado: ${falhas.join("; ")}.`);
  }
}

async function validateContract(client, targets) {
  const { rows } = await client.query(`
    WITH target_function AS (
      SELECT to_regprocedure('public.save_quote_atomic_idempotent(jsonb,jsonb,uuid,jsonb)') AS oid
    )
    SELECT
      to_regclass('public.quote_save_idempotency') IS NOT NULL AS table_exists,
      COALESCE((SELECT c.relrowsecurity FROM pg_class c WHERE c.oid = 'public.quote_save_idempotency'::regclass), false) AS rls_enabled,
      (SELECT oid IS NOT NULL FROM target_function) AS exact_function_exists,
      COALESCE((SELECT NOT p.prosecdef FROM pg_proc p, target_function f WHERE p.oid = f.oid), false) AS security_invoker,
      COALESCE((SELECT p.proconfig @> ARRAY['search_path=pg_catalog, public']::text[] FROM pg_proc p, target_function f WHERE p.oid = f.oid), false) AS safe_search_path,
      (SELECT p.prosrc FROM pg_proc p, target_function f WHERE p.oid = f.oid) AS idempotency_source,
      has_function_privilege('authenticated', 'public.save_quote_atomic_idempotent(jsonb,jsonb,uuid,jsonb)', 'EXECUTE') AS authenticated_can_execute,
      has_function_privilege('anon', 'public.save_quote_atomic_idempotent(jsonb,jsonb,uuid,jsonb)', 'EXECUTE') AS anon_can_execute,
      COALESCE((
        SELECT bool_or(a.grantee = 0 AND a.privilege_type = 'EXECUTE')
        FROM pg_proc p, target_function f,
             LATERAL aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
        WHERE p.oid = f.oid
      ), false) AS public_can_execute,
      has_table_privilege('authenticated', 'public.quote_save_idempotency', 'SELECT') AS can_select,
      has_table_privilege('authenticated', 'public.quote_save_idempotency', 'INSERT') AS can_insert,
      has_table_privilege('authenticated', 'public.quote_save_idempotency', 'UPDATE') AS can_update,
      has_table_privilege('authenticated', 'public.quote_save_idempotency', 'DELETE') AS can_delete,
      (SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND tablename = 'quote_save_idempotency') AS policy_count,
      (SELECT jsonb_object_agg(policyname, jsonb_build_object(
          'roles', roles, 'cmd', cmd, 'qual', qual, 'with_check', with_check
        ))
        FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'quote_save_idempotency') AS policy_contracts,
      EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'quote_save_idempotency'
          AND policyname = 'quote_save_idempotency_select_own' AND cmd = 'SELECT'
          AND roles = ARRAY['authenticated']::name[]
          AND qual LIKE '%auth.uid()%actor_id%'
          AND with_check IS NULL
      ) AS select_policy_safe,
      EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'quote_save_idempotency'
          AND policyname = 'quote_save_idempotency_insert_own' AND cmd = 'INSERT'
          AND roles = ARRAY['authenticated']::name[]
          AND qual IS NULL
          AND with_check LIKE '%auth.uid()%actor_id%'
          AND with_check LIKE '%seller_id%'
      ) AS insert_policy_safe,
      EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'public.quote_save_idempotency'::regclass AND contype = 'p'
          AND pg_get_constraintdef(oid) = 'PRIMARY KEY (actor_id, idempotency_key)'
      ) AS primary_key_exists,
      EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'public.quote_save_idempotency'::regclass AND contype = 'f'
          AND pg_get_constraintdef(oid) LIKE 'FOREIGN KEY (actor_id) REFERENCES auth.users(id)%'
      ) AS actor_fk_exists,
      EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'public.quote_save_idempotency'::regclass AND contype = 'f'
          AND pg_get_constraintdef(oid) LIKE 'FOREIGN KEY (quote_id) REFERENCES quotes(id)%'
      ) AS quote_fk_exists,
      EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'public.quote_save_idempotency'::regclass
          AND conname = 'quote_save_idempotency_payload_hash_check'
          AND pg_get_constraintdef(oid) LIKE '%32%'
          AND pg_get_constraintdef(oid) LIKE '%64%'
      ) AS hash_constraint_exists,
      (SELECT jsonb_object_agg(conname, pg_get_constraintdef(oid))
        FROM pg_constraint
        WHERE conrelid = 'public.quote_save_idempotency'::regclass) AS constraint_contracts,
      (SELECT p.prosrc FROM pg_proc p
        WHERE p.oid = to_regprocedure('public.bulk_update_quote_status_atomic(uuid[],integer[],text,text)')) AS status_source,
      (SELECT p.prosrc FROM pg_proc p
        WHERE p.oid = to_regprocedure('public.assert_quote_transition(uuid,public.quotes,text)')) AS transition_assert_source,
      (SELECT p.prosrc FROM pg_proc p
        WHERE p.oid = to_regprocedure('public.can_manage_quote_scope(uuid,uuid)')) AS quote_scope_source,
      (SELECT p.prosrc FROM pg_proc p
        WHERE p.oid = to_regprocedure('public.notify_singular_quote_submission()')) AS notification_source,
      COALESCE((SELECT p.prosecdef AND p.proconfig @> ARRAY['search_path=pg_catalog, public']::text[]
        FROM pg_proc p
        WHERE p.oid = to_regprocedure('public.bulk_update_quote_status_atomic(uuid[],integer[],text,text)')), false) AS status_security_safe,
      has_function_privilege('authenticated', 'public.bulk_update_quote_status_atomic(uuid[],integer[],text,text)', 'EXECUTE') AS status_authenticated_execute,
      has_function_privilege('anon', 'public.bulk_update_quote_status_atomic(uuid[],integer[],text,text)', 'EXECUTE') AS status_anon_execute,
      COALESCE((SELECT bool_or(a.grantee = 0 AND a.privilege_type = 'EXECUTE')
        FROM pg_proc p,
          LATERAL aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
        WHERE p.oid = to_regprocedure('public.bulk_update_quote_status_atomic(uuid[],integer[],text,text)')), false) AS status_public_execute,
      has_function_privilege('authenticated', 'public.assert_quote_transition(uuid,public.quotes,text)', 'EXECUTE') AS transition_assert_authenticated_execute,
      has_function_privilege('anon', 'public.assert_quote_transition(uuid,public.quotes,text)', 'EXECUTE') AS transition_assert_anon_execute,
      has_function_privilege('service_role', 'public.assert_quote_transition(uuid,public.quotes,text)', 'EXECUTE') AS transition_assert_service_execute,
      COALESCE((SELECT bool_or(a.grantee = 0 AND a.privilege_type = 'EXECUTE')
        FROM pg_proc p,
          LATERAL aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
        WHERE p.oid = to_regprocedure('public.assert_quote_transition(uuid,public.quotes,text)')), false) AS transition_assert_public_execute,
      has_function_privilege('authenticated', 'public.notify_singular_quote_submission()', 'EXECUTE') AS notification_authenticated_execute,
      has_function_privilege('anon', 'public.notify_singular_quote_submission()', 'EXECUTE') AS notification_anon_execute,
      COALESCE((SELECT bool_or(a.grantee = 0 AND a.privilege_type = 'EXECUTE')
        FROM pg_proc p,
          LATERAL aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
        WHERE p.oid = to_regprocedure('public.notify_singular_quote_submission()')), false) AS notification_public_execute,
      EXISTS (
        SELECT 1
        FROM pg_trigger t
        JOIN pg_proc p ON p.oid = t.tgfoid
        WHERE t.tgrelid = 'public.quotes'::regclass
          AND t.tgname = 'trg_notify_singular_quote_submission'
          AND NOT t.tgisinternal
          AND t.tgenabled = 'O'
          AND p.proname = 'notify_singular_quote_submission'
          AND p.prosecdef
          AND p.proconfig @> ARRAY['search_path=pg_catalog, public']::text[]
      ) AS notification_trigger_safe,
      (SELECT pg_get_triggerdef(t.oid)
        FROM pg_trigger t
        WHERE t.tgrelid = 'public.quotes'::regclass
          AND t.tgname = 'trg_notify_singular_quote_submission'
          AND NOT t.tgisinternal) AS notification_trigger_definition,
      (SELECT p.prosrc FROM pg_proc p
        WHERE p.oid = to_regprocedure('public.save_quote_atomic(jsonb,jsonb,uuid,integer,jsonb)')) AS save_atomic_source,
      COALESCE((SELECT NOT p.prosecdef AND p.proconfig @> ARRAY['search_path=pg_catalog, public']::text[]
        FROM pg_proc p
        WHERE p.oid = to_regprocedure('public.save_quote_atomic(jsonb,jsonb,uuid,integer,jsonb)')), false) AS save_atomic_security_safe,
      has_function_privilege('authenticated', 'public.save_quote_atomic(jsonb,jsonb,uuid,integer,jsonb)', 'EXECUTE') AS save_atomic_authenticated_execute,
      has_function_privilege('anon', 'public.save_quote_atomic(jsonb,jsonb,uuid,integer,jsonb)', 'EXECUTE') AS save_atomic_anon_execute,
      COALESCE((SELECT bool_or(a.grantee = 0 AND a.privilege_type = 'EXECUTE')
        FROM pg_proc p,
          LATERAL aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
        WHERE p.oid = to_regprocedure('public.save_quote_atomic(jsonb,jsonb,uuid,integer,jsonb)')), false) AS save_atomic_public_execute,
      EXISTS (
        SELECT 1
        FROM pg_proc p
        JOIN (
          SELECT to_regprocedure('public.save_quote_atomic(jsonb,jsonb,uuid,integer,jsonb)') AS oid
          UNION ALL SELECT to_regprocedure('public.save_quote_atomic_idempotent(jsonb,jsonb,uuid,jsonb)')
          UNION ALL SELECT to_regprocedure('public.bulk_update_quote_status_atomic(uuid[],integer[],text,text)')
          UNION ALL SELECT to_regprocedure('public.assert_quote_transition(uuid,public.quotes,text)')
          UNION ALL SELECT to_regprocedure('public.notify_singular_quote_submission()')
        ) AS sig ON sig.oid = p.oid,
        LATERAL aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
        WHERE a.privilege_type = 'EXECUTE'
          AND a.grantee <> p.proowner
          AND COALESCE((SELECT r.rolname FROM pg_roles r WHERE r.oid = a.grantee), 'PUBLIC')
              NOT IN ('authenticated', 'service_role')
      ) AS foreign_execute_granted,
      (SELECT count(*)
        FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename = ANY(ARRAY[
                        'order_duplicate_requests', 'quote_approval_evidence_keys',
            'sicoob_approval_deliveries', 'sicoob_approval_delivery_archive',
            'sicoob_approval_worker_dispatches'
          ])
          AND policyname = 'deny_non_service_role'
          AND permissive = 'RESTRICTIVE'
          AND roles = ARRAY['public']::name[]
          AND cmd = 'ALL'
          AND qual = 'false') AS internal_deny_policy_count,
      (SELECT count(*) FROM cron.job
        WHERE jobname IN ('archive-old-admin-audit-logs', 'trim-connection-test-history')) AS obsolete_cron_count,
      to_regprocedure('public.archive_old_admin_audit_logs()') IS NULL AS archive_function_removed,
      EXISTS (
        SELECT 1 FROM pg_trigger
        WHERE tgrelid = 'public.connection_test_history'::regclass
          AND tgname = 'trg_trim_connection_test_history'
          AND NOT tgisinternal
          AND tgenabled = 'O'
      ) AS trim_trigger_safe,
      (SELECT count(*)
        FROM pg_proc AS p
        WHERE p.oid = ANY (ARRAY[
          'public.handle_updated_at()'::regprocedure,
          'public.sync_is_active_with_deleted_at()'::regprocedure,
          'public.determine_sicoob_order_flow_status()'::regprocedure,
          'public.update_notification_updated_at()'::regprocedure
        ]::oid[])
          AND p.proconfig @> ARRAY['search_path=pg_catalog, public']::text[]
      ) AS hardened_search_path_count,
      (SELECT count(*)
        FROM pg_trigger
        WHERE tgrelid = 'public.mcp_api_keys'::regclass
          AND tgname = ANY(ARRAY[
            'trg_audit_mcp_key_insert',
            'trg_audit_mcp_key_revoke',
            'trg_log_mcp_key_changes'
          ])
          AND NOT tgisinternal
      ) AS legacy_mcp_audit_trigger_count,
      EXISTS (
        SELECT 1 FROM pg_trigger
        WHERE tgrelid = 'public.mcp_api_keys'::regclass
          AND tgname = 'trg_audit_mcp_api_keys'
          AND NOT tgisinternal
          AND tgenabled = 'O'
      ) AS canonical_mcp_audit_trigger_enabled,
      EXISTS (
        SELECT 1 FROM pg_trigger
        WHERE tgrelid = 'public.mcp_api_keys'::regclass
          AND tgname = 'trg_guard_mcp_api_keys'
          AND NOT tgisinternal
          AND tgenabled = 'O'
      ) AS mcp_write_guard_enabled,
      (SELECT count(*)
        FROM unnest(ARRAY[
           'public.idx_password_reset_requests_reviewed_by',
          'public.idx_password_reset_requests_user_id',
          'public.idx_quote_approval_tokens_signature_key_id',
          'public.idx_quote_save_idempotency_quote_id',
          'public.idx_sicoob_approval_delegations_pa_id',
          'public.idx_sicoob_approval_delegations_revoked_by',
          'public.idx_sicoob_approval_deliveries_supersedes_delivery',
          'public.idx_sicoob_approval_requests_delegation',
          'public.idx_sicoob_approval_requests_delegator',
          'public.idx_sicoob_document_registry_order_id',
          'public.idx_sicoob_document_registry_uploaded_by',
          'public.idx_sicoob_invitations_access_revoked_by',
          'public.idx_sicoob_invitations_revoked_by',
          'public.idx_sicoob_invitations_superseded_by',
          'public.idx_sicoob_shipments_photo_uploaded_by',
          'public.idx_sicoob_reorder_requests_quote_id'
        ]::text[]) AS expected(index_name)
        WHERE to_regclass(expected.index_name) IS NOT NULL
      ) AS covered_fk_index_count,
      (SELECT count(*)
        FROM unnest(ARRAY[
          'public.idx_admin_audit_log_y2026_m05_created_at',
          'public.idx_admin_audit_log_y2026_m06_created_at',
          'public.idx_invoices_order',
          'public.idx_profiles_cooperativa',
          'public.idx_profiles_pa',
          'public.idx_personalizations_item',
          'public.idx_fk_sicoob_delivery_allocations_order_item_id_fkey',
          'public.idx_fk_sicoob_delivery_destinations_pa_id_fkey',
          'public.idx_fk_sicoob_delivery_receipt_events_received_by_fkey'
        ]::text[]) AS obsolete(index_name)
        WHERE to_regclass(obsolete.index_name) IS NOT NULL
      ) AS obsolete_duplicate_index_count,
      (SELECT count(*)
        FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename NOT LIKE 'admin_audit_log_y%'
          AND (
            COALESCE(qual, '') ~ 'auth\\.(uid|role|jwt)\\(\\)'
            OR COALESCE(with_check, '') ~ 'auth\\.(uid|role|jwt)\\(\\)'
          )
          AND CONCAT_WS(' ', qual, with_check) !~* 'select\\s+auth\\.(uid|role|jwt)\\(\\)'
      ) AS rls_auth_initplan_candidate_count,
      (SELECT count(*)
        FROM pg_policies
        WHERE schemaname = 'public'
          AND policyname ~ '^sicoob_merged_[0-9a-f]{16}_(select|insert|update|delete)$'
      ) AS consolidated_rls_policy_count,
      (SELECT count(DISTINCT tablename)
        FROM pg_policies
        WHERE schemaname = 'public'
          AND policyname ~ '^sicoob_merged_[0-9a-f]{16}_(select|insert|update|delete)$'
      ) AS consolidated_rls_table_count,
      (SELECT count(*)
        FROM pg_policies
        WHERE schemaname = 'public'
          AND policyname ~ '^sicoob_merged_[0-9a-f]{16}_(select|insert|update|delete)$'
          AND roles = ARRAY['public']::name[]
      ) AS consolidated_rls_public_policy_count,
      (SELECT count(*)
        FROM pg_policies
        WHERE schemaname = 'public'
          AND policyname ~ '^sicoob_merged_[0-9a-f]{16}_(select|insert|update|delete)$'
          AND roles = ARRAY['authenticated', 'service_role']::name[]
      ) AS consolidated_rls_protected_policy_count,
      (SELECT count(*)
        FROM pg_policies
        WHERE schemaname = 'public'
          AND policyname ~ '^sicoob_merged_[0-9a-f]{16}_(select|insert|update|delete)$'
          AND (
            permissive <> 'PERMISSIVE'
            OR NOT (
              roles = ARRAY['public']::name[]
              OR roles = ARRAY['authenticated', 'service_role']::name[]
            )
            OR cmd = 'ALL'
          )
      ) AS invalid_consolidated_rls_policy_count,
      (SELECT count(DISTINCT pol.oid)
        FROM pg_policy AS pol
        JOIN pg_class AS cls ON cls.oid = pol.polrelid
        JOIN pg_namespace AS ns ON ns.oid = cls.relnamespace
        JOIN pg_depend AS dep
          ON dep.classid = 'pg_policy'::regclass
         AND dep.objid = pol.oid
         AND dep.refclassid = 'pg_proc'::regclass
        JOIN pg_proc AS proc ON proc.oid = dep.refobjid
        WHERE ns.nspname = 'public'
          AND cls.relname NOT LIKE 'admin_audit_log_y%'
          AND 0 = ANY (pol.polroles)
          AND NOT has_function_privilege('anon', proc.oid, 'EXECUTE')
      ) AS anon_blocked_rls_dependency_count,
      (SELECT count(*)
        FROM pg_policies
        WHERE schemaname = 'public'
          AND policyname = ANY (ARRAY[
            'sicoob_anon_cms_banners_select',
            'sicoob_anon_cms_sections_select',
            'newsletter_anon_signup',
            'sicoob_anon_product_categories_select'
          ])
          AND roles = ARRAY['anon']::name[]
          AND permissive = 'PERMISSIVE'
      ) AS explicit_anon_policy_count,
      (SELECT count(*)
        FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename = 'sicoob_rls_audit_logs'
      ) AS audit_rls_policy_count,
      EXISTS (
        SELECT 1
        FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename = 'sicoob_rls_audit_logs'
          AND policyname = 'Devs consultam auditoria RLS'
          AND roles = ARRAY['authenticated']::name[]
          AND cmd = 'SELECT'
          AND qual LIKE '%can_view_audit_logs%'
      ) AS audit_rls_policy_safe,
      NOT has_table_privilege('anon', 'public.sicoob_rls_audit_logs', 'SELECT')
        AS audit_anon_select_revoked,
      EXISTS (
        SELECT 1
        FROM pg_trigger AS t
        JOIN pg_proc AS p ON p.oid = t.tgfoid
        WHERE t.tgrelid = 'public.catalog_marketing_terms'::regclass
          AND t.tgname = 'preserve_catalog_marketing_term_authorship'
          AND NOT t.tgisinternal
          AND t.tgenabled = 'O'
          AND p.proname = 'preserve_catalog_marketing_term_authorship'
          AND NOT p.prosecdef
          AND p.proconfig @> ARRAY['search_path=""']::text[]
          AND p.prosrc LIKE '%NEW.created_by IS DISTINCT FROM OLD.created_by%'
          AND p.prosrc LIKE '%NEW.updated_by := (SELECT auth.uid())%'
          AND NOT has_function_privilege('anon', p.oid, 'EXECUTE')
          AND NOT has_function_privilege('authenticated', p.oid, 'EXECUTE')
      ) AS marketing_authorship_trigger_safe,
      EXISTS (
        SELECT 1
        FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename = 'catalog_marketing_terms'
          AND policyname = 'Curadores inserem termos de marketing'
          AND roles = ARRAY['authenticated']::name[]
          AND cmd = 'INSERT'
          AND with_check LIKE '%created_by%auth.uid()%'
      ) AS marketing_insert_authorship_safe,
      COALESCE((SELECT
          p.prosecdef
          AND p.proconfig @> ARRAY['search_path=pg_catalog, public']::text[]
          AND NOT has_function_privilege('anon', p.oid, 'EXECUTE')
          AND NOT has_function_privilege('authenticated', p.oid, 'EXECUTE')
          AND has_function_privilege('service_role', p.oid, 'EXECUTE')
          AND p.prosrc LIKE '%ORDER BY ranked.score DESC%'
        FROM pg_proc AS p
        WHERE p.oid = to_regprocedure(
          'public.search_products_semantic(text,jsonb,integer)'
        )), false) AS semantic_search_contract_safe,
      EXISTS (
        SELECT 1
        FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename = 'pa_budgets'
          AND policyname = 'pa_budgets_anon_deny'
          AND permissive = 'RESTRICTIVE'
          AND roles = ARRAY['anon']::name[]
          AND cmd = 'ALL'
          AND qual = 'false'
          AND with_check = 'false'
      ) AS pa_budgets_restrictive_policy_safe,
      EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'public.favorite_items'::regclass
          AND conname = 'favorite_items_list_product_variant_key'
          AND contype = 'u'
          AND pg_get_constraintdef(oid)
            = 'UNIQUE NULLS NOT DISTINCT (list_id, product_id, variant_id)'
      ) AS favorite_items_upsert_constraint_safe,
      to_regclass('public.idx_favorite_items_unique') IS NULL
        AS favorite_items_legacy_index_removed,
      ${APPROVAL_WORKER_STRUCTURE_SAFE_SQL} AS approval_worker_structure_safe,
      ${APPROVAL_WORKER_MONITOR_SAFE_SQL} AS approval_worker_monitor_safe,
      (SELECT p.prosrc FROM pg_proc p
        WHERE p.oid = to_regprocedure('public.monitor_sicoob_approval_worker()')) AS monitor_source
  `);
  const result = rows[0];
  const idempotencyMigration = latestDefiner(targets, "save_quote_atomic_idempotent");
  const statusMigration = latestDefiner(targets, "bulk_update_quote_status_atomic");
  const notificationMigration = latestDefiner(targets, "notify_singular_quote_submission");
  const identityMigration = latestDefiner(targets, "save_quote_atomic");
  const transitionMigration = latestDefiner(targets, "assert_quote_transition");
  const quoteScopeMigration = latestDefiner(targets, "can_manage_quote_scope");
  if (!idempotencyMigration || !statusMigration || !notificationMigration || !identityMigration
      || !transitionMigration || !quoteScopeMigration) {
    throw new Error("Allowlist incompleta para validar os corpos das funções críticas.");
  }
  const sourceHashesValid = typeof result?.idempotency_source === "string"
    && typeof result.status_source === "string"
    && typeof result.notification_source === "string"
    && typeof result.save_atomic_source === "string"
    && typeof result.transition_assert_source === "string"
    && typeof result.quote_scope_source === "string"
    && typeof result.monitor_source === "string"
    && sha256(result.idempotency_source.trim()) === sha256(
      extractFunctionBody(idempotencyMigration.sql, "save_quote_atomic_idempotent"),
    )
    && sha256(result.status_source.trim()) === sha256(
      extractFunctionBody(statusMigration.sql, "bulk_update_quote_status_atomic"),
    )
    && sha256(result.notification_source.trim()) === sha256(
      extractFunctionBody(notificationMigration.sql, "notify_singular_quote_submission"),
    )
    && sha256(result.save_atomic_source.trim()) === sha256(
      extractFunctionBody(identityMigration.sql, "save_quote_atomic"),
    )
    && sha256(result.transition_assert_source.trim()) === sha256(
      extractFunctionBody(transitionMigration.sql, "assert_quote_transition"),
    )
    && sha256(result.quote_scope_source.trim()) === sha256(
      extractFunctionBody(quoteScopeMigration.sql, "can_manage_quote_scope"),
    )
    && sha256(result.monitor_source.trim()) === sha256(approvalWorkerMonitorBody());
  const normalizeExpression = (value) => typeof value === "string"
    ? value.replace(/\s+/g, " ").trim()
    : value;
  const selectPolicy = result?.policy_contracts?.quote_save_idempotency_select_own;
  const insertPolicy = result?.policy_contracts?.quote_save_idempotency_insert_own;
  const policiesExact = Number(result?.policy_count) === 2
    && JSON.stringify(selectPolicy?.roles) === JSON.stringify(["authenticated"])
    && selectPolicy?.cmd === "SELECT"
    && normalizeExpression(selectPolicy?.qual) === "(( SELECT auth.uid() AS uid) = actor_id)"
    && selectPolicy?.with_check === null
    && JSON.stringify(insertPolicy?.roles) === JSON.stringify(["authenticated"])
    && insertPolicy?.cmd === "INSERT"
    && insertPolicy?.qual === null
    && normalizeExpression(insertPolicy?.with_check) === "((( SELECT auth.uid() AS uid) = actor_id) AND (EXISTS ( SELECT 1 FROM quotes q WHERE ((q.id = quote_save_idempotency.quote_id) AND (q.seller_id = ( SELECT auth.uid() AS uid))))))";
  const constraintContracts = result?.constraint_contracts;
  const constraintsExact = constraintContracts
    && Object.keys(constraintContracts).length === 4
    && constraintContracts.quote_save_idempotency_actor_id_fkey
      === "FOREIGN KEY (actor_id) REFERENCES auth.users(id) ON DELETE CASCADE"
    && constraintContracts.quote_save_idempotency_payload_hash_check
      === "CHECK ((length(payload_hash) = ANY (ARRAY[32, 64])))"
    && constraintContracts.quote_save_idempotency_pkey
      === "PRIMARY KEY (actor_id, idempotency_key)"
    && constraintContracts.quote_save_idempotency_quote_id_fkey
      === "FOREIGN KEY (quote_id) REFERENCES quotes(id) ON DELETE CASCADE";
  const triggerDefinitionExact = result?.notification_trigger_definition
    === "CREATE TRIGGER trg_notify_singular_quote_submission AFTER UPDATE OF status ON public.quotes FOR EACH ROW EXECUTE FUNCTION notify_singular_quote_submission()";
  const valid = result?.table_exists && result.rls_enabled && result.exact_function_exists
    && result.security_invoker && result.safe_search_path && sourceHashesValid
    && result.authenticated_can_execute
    && !result.anon_can_execute && !result.public_can_execute && result.can_select && result.can_insert
    && !result.can_update && !result.can_delete && policiesExact
    && result.select_policy_safe && result.insert_policy_safe && result.primary_key_exists
    && result.actor_fk_exists && result.quote_fk_exists && result.hash_constraint_exists && constraintsExact
    && result.status_security_safe && result.status_authenticated_execute
    && !result.status_anon_execute && !result.status_public_execute
    && !result.transition_assert_authenticated_execute
    && !result.transition_assert_anon_execute && !result.transition_assert_service_execute
    && !result.transition_assert_public_execute
    && !result.notification_authenticated_execute && !result.notification_anon_execute
    && !result.notification_public_execute
    && result.notification_trigger_safe && triggerDefinitionExact
    && result.save_atomic_security_safe && result.save_atomic_authenticated_execute
    && !result.save_atomic_anon_execute && !result.save_atomic_public_execute
    && !result.foreign_execute_granted
    && Number(result.internal_deny_policy_count) === 5
    && Number(result.obsolete_cron_count) === 0
    && result.archive_function_removed
    && result.trim_trigger_safe
    && Number(result.hardened_search_path_count) === 4
    && Number(result.legacy_mcp_audit_trigger_count) === 0
    && result.canonical_mcp_audit_trigger_enabled
    && result.mcp_write_guard_enabled
    && Number(result.covered_fk_index_count) === 16
    && Number(result.obsolete_duplicate_index_count) === 0
    && Number(result.rls_auth_initplan_candidate_count) === 0
    // Piso, não igualdade, e piso medido na realidade do banco.
    //
    // Por que mudou (18/11/2026): este contrato bloqueava o aplicador desde
    // 13/11. Com as 6 migrations autorizadas pendentes aplicadas em transação
    // revertida no projeto cfmzkthhgliqelozlmwu, as contagens reais são
    // 222 policies / 63 tabelas / 58 públicas / 164 protegidas. O contrato exigia
    // 57 públicas e 165 protegidas, números escritos antes de
    // 20261113170000_use_semantic_admin_helper_in_favorite_policies consolidar as
    // policies de favoritos. A igualdade também transformava qualquer policy
    // `sicoob_merged` conforme acrescentada depois em cancelamento do lote.
    //
    // 09/12/2026: o piso caiu de 222/164 para 221/163 porque 20261207390000 remove
    // de propósito `sicoob_merged_ef57a9c715eba979_update` de pa_budgets (SIC-021:
    // a OR legada deixava o gerente do PA alterar a própria verba). Era a única
    // policy `sicoob_merged` removida pelo lote; o APLICAR 48230477525 cancelou
    // exatamente nas cláusulas de piso (c45/c48).
    //
    // O conteúdo de segurança continua garantido pelas checagens estruturais
    // abaixo (permissive, roles permitidos e cmd <> ALL); o piso garante que a
    // consolidação de 20261007233000 não foi desfeita.
    && Number(result.consolidated_rls_policy_count) >= 221
    && Number(result.consolidated_rls_table_count) >= 63
    && Number(result.consolidated_rls_public_policy_count) >= 57
    && Number(result.consolidated_rls_protected_policy_count) >= 163
    && Number(result.invalid_consolidated_rls_policy_count) === 0
    && Number(result.anon_blocked_rls_dependency_count) === 0
    && Number(result.explicit_anon_policy_count) === 4
    && Number(result.audit_rls_policy_count) === 1
    && result.audit_rls_policy_safe && result.audit_anon_select_revoked
    && result.marketing_authorship_trigger_safe && result.marketing_insert_authorship_safe
    && result.semantic_search_contract_safe
    && result.pa_budgets_restrictive_policy_safe
    && result.favorite_items_upsert_constraint_safe
    && result.favorite_items_legacy_index_removed
    && result.approval_worker_structure_safe
    && result.approval_worker_monitor_safe;
  if (!valid) {
    const diagnostic = { ...(result ?? {}) };
    delete diagnostic.idempotency_source;
    delete diagnostic.status_source;
    delete diagnostic.notification_source;
    delete diagnostic.save_atomic_source;
    delete diagnostic.monitor_source;
    throw new Error(`Contrato remoto de idempotência inválido: ${JSON.stringify({
      ...diagnostic,
      source_hashes_valid: sourceHashesValid,
      policies_exact: policiesExact,
      constraints_exact: constraintsExact,
      trigger_definition_exact: triggerDefinitionExact,
      approval_worker_monitor_safe: result?.approval_worker_monitor_safe,
      monitor_source: typeof result?.monitor_source === "string" ? "exposed" : result?.monitor_source,
    })}`);
  }
  if (targets.some((target) => target.version === "20261125100000")) {
    await validateNotificationFunctionContract(client);
  }
}

export function buildManagementApiBatch(targets, before) {
  const currentRows = targets
    .filter((target) => before.has(target.version))
    .map((target) => {
      const row = before.get(target.version);
      return { version: row.version, name: row.name, statements: row.statements };
    })
    // Mesma ordem do jsonb_agg(... ORDER BY version) da guarda: a allowlist não está em ordem de
    // versão, e array jsonb compara por posição — fora de ordem a guarda cancelava todo lote.
    .sort((a, b) => (a.version < b.version ? -1 : a.version > b.version ? 1 : 0));
  const versions = targets.map((target) => dollarQuote(target.version, "version")).join(", ");
  const expectedState = dollarQuote(JSON.stringify(currentRows), "expected_state");
  const pending = targets.filter((target) => !before.has(target.version));
  const migrations = pending.map((target) => `
${target.sql}
INSERT INTO supabase_migrations.schema_migrations(version, statements, name)
VALUES (
  ${dollarQuote(target.version, "ledger_version")},
  ARRAY[${dollarQuote(target.sql, "ledger_sql")}]::text[],
  ${dollarQuote(target.name, "ledger_name")}
);`).join("\n");
  const idempotencyMigration = latestDefiner(targets, "save_quote_atomic_idempotent");
  const statusMigration = latestDefiner(targets, "bulk_update_quote_status_atomic");
  const notificationMigration = latestDefiner(targets, "notify_singular_quote_submission");
  const identityMigration = latestDefiner(targets, "save_quote_atomic");
  const transitionMigration = latestDefiner(targets, "assert_quote_transition");
  const quoteScopeMigration = latestDefiner(targets, "can_manage_quote_scope");
  if (!idempotencyMigration || !statusMigration || !notificationMigration || !identityMigration
      || !transitionMigration || !quoteScopeMigration) {
    throw new Error("Allowlist incompleta para montar a validação transacional.");
  }
  const idempotencyBody = dollarQuote(
    extractFunctionBody(idempotencyMigration.sql, "save_quote_atomic_idempotent"),
    "idempotency_body",
  );
  const statusBody = dollarQuote(
    extractFunctionBody(statusMigration.sql, "bulk_update_quote_status_atomic"),
    "status_body",
  );
  const notificationBody = dollarQuote(
    extractFunctionBody(notificationMigration.sql, "notify_singular_quote_submission"),
    "notification_body",
  );
  const saveAtomicBody = dollarQuote(
    extractFunctionBody(identityMigration.sql, "save_quote_atomic"),
    "save_atomic_body",
  );
  const transitionBody = dollarQuote(
    extractFunctionBody(transitionMigration.sql, "assert_quote_transition"),
    "transition_body",
  );
  const quoteScopeBody = dollarQuote(
    extractFunctionBody(quoteScopeMigration.sql, "can_manage_quote_scope"),
    "quote_scope_body",
  );
  const notificationGuard = targets.some((target) => target.version === "20261125100000") ? `
DO $sicoob_notification_guard$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_proc AS p
    WHERE p.oid = to_regprocedure('public.cleanup_old_notifications()')
      AND p.prorettype = 'void'::regtype
      AND p.prosecdef
      AND p.proconfig @> ARRAY['search_path=public']::text[]
      AND NOT has_function_privilege('anon', p.oid, 'EXECUTE')
      AND NOT has_function_privilege('authenticated', p.oid, 'EXECUTE')
      AND has_function_privilege('service_role', p.oid, 'EXECUTE')
  ) THEN
    RAISE EXCEPTION 'Contrato de cleanup_old_notifications violado; lote cancelado.';
  END IF;
END;
$sicoob_notification_guard$;
` : "";
  return `BEGIN;
SET LOCAL statement_timeout = '2min';
SELECT pg_advisory_xact_lock(hashtext('sicoob-allowlisted-migrations'));
DO $sicoob_state_guard$
BEGIN
  IF (
    SELECT COALESCE(
      jsonb_agg(jsonb_build_object(
        'version', version,
        'name', name,
        'statements', statements
      ) ORDER BY version),
      '[]'::jsonb
    )
    FROM supabase_migrations.schema_migrations
    WHERE version = ANY(ARRAY[${versions}]::text[])
  ) IS DISTINCT FROM ${expectedState}::jsonb THEN
    RAISE EXCEPTION 'O ledger mudou depois do preflight; lote cancelado.';
  END IF;
END;
$sicoob_state_guard$;
${migrations}
${renderContractGuard(`
     to_regclass('public.quote_save_idempotency') IS NULL
     OR NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.quote_save_idempotency'::regclass)
     OR (SELECT btrim(prosrc, E' \n\r\t') FROM pg_proc WHERE oid = to_regprocedure('public.save_quote_atomic_idempotent(jsonb,jsonb,uuid,jsonb)'))
        IS DISTINCT FROM ${idempotencyBody}
     OR (SELECT btrim(prosrc, E' \n\r\t') FROM pg_proc WHERE oid = to_regprocedure('public.bulk_update_quote_status_atomic(uuid[],integer[],text,text)'))
        IS DISTINCT FROM ${statusBody}
     OR (SELECT btrim(prosrc, E' \n\r\t') FROM pg_proc WHERE oid = to_regprocedure('public.notify_singular_quote_submission()'))
        IS DISTINCT FROM ${notificationBody}
     OR (SELECT btrim(prosrc, E' \n\r\t') FROM pg_proc WHERE oid = to_regprocedure('public.save_quote_atomic(jsonb,jsonb,uuid,integer,jsonb)'))
        IS DISTINCT FROM ${saveAtomicBody}
     OR (SELECT btrim(prosrc, E' \n\r\t') FROM pg_proc WHERE oid = to_regprocedure('public.assert_quote_transition(uuid,public.quotes,text)'))
        IS DISTINCT FROM ${transitionBody}
     OR (SELECT btrim(prosrc, E' \n\r\t') FROM pg_proc WHERE oid = to_regprocedure('public.can_manage_quote_scope(uuid,uuid)'))
        IS DISTINCT FROM ${quoteScopeBody}
     OR NOT ${APPROVAL_WORKER_STRUCTURE_SAFE_SQL}
     OR NOT ${APPROVAL_WORKER_MONITOR_SAFE_SQL}
     OR (SELECT btrim(prosrc, E' \n\r\t') FROM pg_proc WHERE oid = to_regprocedure('public.monitor_sicoob_approval_worker()'))
        IS DISTINCT FROM ${dollarQuote(approvalWorkerMonitorBody(), "monitor_body")}
     OR COALESCE((SELECT prosecdef OR NOT (proconfig @> ARRAY['search_path=pg_catalog, public']::text[])
        FROM pg_proc WHERE oid = to_regprocedure('public.save_quote_atomic(jsonb,jsonb,uuid,integer,jsonb)')), true)
     OR COALESCE((SELECT prosecdef OR NOT (proconfig @> ARRAY['search_path=pg_catalog, public']::text[])
        FROM pg_proc WHERE oid = to_regprocedure('public.save_quote_atomic_idempotent(jsonb,jsonb,uuid,jsonb)')), true)
     OR COALESCE((SELECT NOT prosecdef OR NOT (proconfig @> ARRAY['search_path=pg_catalog, public']::text[])
        FROM pg_proc WHERE oid = to_regprocedure('public.bulk_update_quote_status_atomic(uuid[],integer[],text,text)')), true)
     OR COALESCE((SELECT NOT prosecdef OR NOT (proconfig @> ARRAY['search_path=pg_catalog, public']::text[])
        FROM pg_proc WHERE oid = to_regprocedure('public.notify_singular_quote_submission()')), true)
     OR COALESCE((SELECT NOT prosecdef OR NOT (proconfig @> ARRAY['search_path=pg_catalog, public']::text[])
        FROM pg_proc WHERE oid = to_regprocedure('public.assert_quote_transition(uuid,public.quotes,text)')), true)
     OR EXISTS (
       SELECT 1
       FROM pg_proc p
       JOIN (
         SELECT to_regprocedure('public.save_quote_atomic(jsonb,jsonb,uuid,integer,jsonb)') AS oid
         UNION ALL SELECT to_regprocedure('public.save_quote_atomic_idempotent(jsonb,jsonb,uuid,jsonb)')
         UNION ALL SELECT to_regprocedure('public.bulk_update_quote_status_atomic(uuid[],integer[],text,text)')
         UNION ALL SELECT to_regprocedure('public.assert_quote_transition(uuid,public.quotes,text)')
         UNION ALL SELECT to_regprocedure('public.notify_singular_quote_submission()')
       ) AS sig ON sig.oid = p.oid,
       LATERAL aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
       WHERE a.privilege_type = 'EXECUTE'
         AND a.grantee <> p.proowner
         AND COALESCE((SELECT r.rolname FROM pg_roles r WHERE r.oid = a.grantee), 'PUBLIC')
             NOT IN ('authenticated', 'service_role')
     )
     OR NOT has_function_privilege('authenticated', 'public.save_quote_atomic(jsonb,jsonb,uuid,integer,jsonb)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.save_quote_atomic(jsonb,jsonb,uuid,integer,jsonb)', 'EXECUTE')
     OR EXISTS (
       SELECT 1 FROM pg_proc p,
         LATERAL aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
       WHERE p.oid = to_regprocedure('public.save_quote_atomic(jsonb,jsonb,uuid,integer,jsonb)')
         AND a.grantee = 0 AND a.privilege_type = 'EXECUTE'
     )
     OR NOT has_function_privilege('authenticated', 'public.save_quote_atomic_idempotent(jsonb,jsonb,uuid,jsonb)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.save_quote_atomic_idempotent(jsonb,jsonb,uuid,jsonb)', 'EXECUTE')
     OR EXISTS (
       SELECT 1 FROM pg_proc p,
         LATERAL aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
       WHERE p.oid = to_regprocedure('public.save_quote_atomic_idempotent(jsonb,jsonb,uuid,jsonb)')
         AND a.grantee = 0 AND a.privilege_type = 'EXECUTE'
     )
     OR NOT has_function_privilege('authenticated', 'public.bulk_update_quote_status_atomic(uuid[],integer[],text,text)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.bulk_update_quote_status_atomic(uuid[],integer[],text,text)', 'EXECUTE')
     OR EXISTS (
       SELECT 1 FROM pg_proc p,
         LATERAL aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
       WHERE p.oid = to_regprocedure('public.bulk_update_quote_status_atomic(uuid[],integer[],text,text)')
         AND a.grantee = 0 AND a.privilege_type = 'EXECUTE'
     )
     OR has_function_privilege('authenticated', 'public.assert_quote_transition(uuid,public.quotes,text)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.assert_quote_transition(uuid,public.quotes,text)', 'EXECUTE')
     OR has_function_privilege('service_role', 'public.assert_quote_transition(uuid,public.quotes,text)', 'EXECUTE')
     OR EXISTS (
       SELECT 1 FROM pg_proc p,
         LATERAL aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
       WHERE p.oid = to_regprocedure('public.assert_quote_transition(uuid,public.quotes,text)')
         AND a.grantee = 0 AND a.privilege_type = 'EXECUTE'
     )
     OR has_function_privilege('authenticated', 'public.notify_singular_quote_submission()', 'EXECUTE')
     OR has_function_privilege('anon', 'public.notify_singular_quote_submission()', 'EXECUTE')
     OR EXISTS (
       SELECT 1 FROM pg_proc p,
         LATERAL aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
       WHERE p.oid = to_regprocedure('public.notify_singular_quote_submission()')
         AND a.grantee = 0 AND a.privilege_type = 'EXECUTE'
     )
     OR NOT EXISTS (
       SELECT 1 FROM pg_trigger
       WHERE tgrelid = 'public.quotes'::regclass
         AND tgname = 'trg_notify_singular_quote_submission'
         AND NOT tgisinternal
         AND tgenabled = 'O'
     )
     OR (SELECT count(*) FROM pg_policies
         WHERE schemaname = 'public'
           AND tablename = ANY(ARRAY[
                          'order_duplicate_requests', 'quote_approval_evidence_keys',
             'sicoob_approval_deliveries', 'sicoob_approval_delivery_archive',
             'sicoob_approval_worker_dispatches'
           ])
           AND policyname = 'deny_non_service_role'
           AND permissive = 'RESTRICTIVE'
           AND roles = ARRAY['public']::name[]
           AND cmd = 'ALL'
           AND qual = 'false') <> 5
     OR EXISTS (
       SELECT 1 FROM cron.job
       WHERE jobname IN ('archive-old-admin-audit-logs', 'trim-connection-test-history')
     )
     OR to_regprocedure('public.archive_old_admin_audit_logs()') IS NOT NULL
     OR NOT EXISTS (
       SELECT 1 FROM pg_trigger
       WHERE tgrelid = 'public.connection_test_history'::regclass
         AND tgname = 'trg_trim_connection_test_history'
         AND NOT tgisinternal
         AND tgenabled = 'O'
     )
     OR EXISTS (
       SELECT 1 FROM pg_trigger
       WHERE tgrelid = 'public.mcp_api_keys'::regclass
         AND tgname = ANY(ARRAY[
           'trg_audit_mcp_key_insert',
           'trg_audit_mcp_key_revoke',
           'trg_log_mcp_key_changes'
         ])
         AND NOT tgisinternal
     )
     OR NOT EXISTS (
       SELECT 1 FROM pg_trigger
       WHERE tgrelid = 'public.mcp_api_keys'::regclass
         AND tgname = 'trg_audit_mcp_api_keys'
         AND NOT tgisinternal
         AND tgenabled = 'O'
     )
     OR NOT EXISTS (
       SELECT 1 FROM pg_trigger
       WHERE tgrelid = 'public.mcp_api_keys'::regclass
         AND tgname = 'trg_guard_mcp_api_keys'
         AND NOT tgisinternal
         AND tgenabled = 'O'
     )
     OR (SELECT count(*)
       FROM unnest(ARRAY[
         'public.idx_password_reset_requests_reviewed_by',
         'public.idx_password_reset_requests_user_id',
         'public.idx_quote_approval_tokens_signature_key_id',
         'public.idx_quote_save_idempotency_quote_id',
         'public.idx_sicoob_approval_delegations_pa_id',
         'public.idx_sicoob_approval_delegations_revoked_by',
         'public.idx_sicoob_approval_deliveries_supersedes_delivery',
         'public.idx_sicoob_approval_requests_delegation',
         'public.idx_sicoob_approval_requests_delegator',
         'public.idx_sicoob_document_registry_order_id',
         'public.idx_sicoob_document_registry_uploaded_by',
         'public.idx_sicoob_invitations_access_revoked_by',
         'public.idx_sicoob_invitations_revoked_by',
         'public.idx_sicoob_invitations_superseded_by',
         'public.idx_sicoob_shipments_photo_uploaded_by',
         'public.idx_sicoob_reorder_requests_quote_id'
       ]::text[]) AS expected(index_name)
       WHERE to_regclass(expected.index_name) IS NOT NULL) <> 16
     OR EXISTS (
       SELECT 1
       FROM unnest(ARRAY[
         'public.idx_admin_audit_log_y2026_m05_created_at',
         'public.idx_admin_audit_log_y2026_m06_created_at',
         'public.idx_invoices_order',
         'public.idx_profiles_cooperativa',
         'public.idx_profiles_pa',
         'public.idx_personalizations_item',
         'public.idx_fk_sicoob_delivery_allocations_order_item_id_fkey',
         'public.idx_fk_sicoob_delivery_destinations_pa_id_fkey',
         'public.idx_fk_sicoob_delivery_receipt_events_received_by_fkey'
       ]::text[]) AS obsolete(index_name)
       WHERE to_regclass(obsolete.index_name) IS NOT NULL
     )
     OR EXISTS (
       SELECT 1
       FROM pg_policies
       WHERE schemaname = 'public'
         AND tablename NOT LIKE 'admin_audit_log_y%'
         AND (
           COALESCE(qual, '') ~ 'auth\\.(uid|role|jwt)\\(\\)'
           OR COALESCE(with_check, '') ~ 'auth\\.(uid|role|jwt)\\(\\)'
         )
         AND CONCAT_WS(' ', qual, with_check) !~* 'select\\s+auth\\.(uid|role|jwt)\\(\\)'
     )
     -- Piso, não igualdade: ver comentário em validateContract. A consolidação de
     -- 20261007233000 é o mínimo que precisa continuar de pé; policies
     -- sicoob_merged conformes acrescentadas depois (20261016170000 e
     -- 20261016171500) não podem cancelar o lote. A forma das policies continua
     -- exigida pela checagem estrutural logo abaixo.
     OR (SELECT count(*)
       FROM pg_policies
       WHERE schemaname = 'public'
         AND policyname ~ '^sicoob_merged_[0-9a-f]{16}_(select|insert|update|delete)$') < 221
     OR (SELECT count(DISTINCT tablename)
       FROM pg_policies
       WHERE schemaname = 'public'
         AND policyname ~ '^sicoob_merged_[0-9a-f]{16}_(select|insert|update|delete)$') < 63
     OR (SELECT count(*)
       FROM pg_policies
       WHERE schemaname = 'public'
         AND policyname ~ '^sicoob_merged_[0-9a-f]{16}_(select|insert|update|delete)$'
         AND roles = ARRAY['public']::name[]) < 57
     OR (SELECT count(*)
       FROM pg_policies
       WHERE schemaname = 'public'
         AND policyname ~ '^sicoob_merged_[0-9a-f]{16}_(select|insert|update|delete)$'
         AND roles = ARRAY['authenticated', 'service_role']::name[]) < 163
     OR EXISTS (
       SELECT 1
       FROM pg_policies
       WHERE schemaname = 'public'
         AND policyname ~ '^sicoob_merged_[0-9a-f]{16}_(select|insert|update|delete)$'
         AND (
           permissive <> 'PERMISSIVE'
           OR NOT (
             roles = ARRAY['public']::name[]
             OR roles = ARRAY['authenticated', 'service_role']::name[]
           )
           OR cmd = 'ALL'
         )
     )
     OR EXISTS (
       SELECT 1
       FROM pg_policy AS pol
       JOIN pg_class AS cls ON cls.oid = pol.polrelid
       JOIN pg_namespace AS ns ON ns.oid = cls.relnamespace
       JOIN pg_depend AS dep
         ON dep.classid = 'pg_policy'::regclass
        AND dep.objid = pol.oid
        AND dep.refclassid = 'pg_proc'::regclass
       JOIN pg_proc AS proc ON proc.oid = dep.refobjid
       WHERE ns.nspname = 'public'
         AND cls.relname NOT LIKE 'admin_audit_log_y%'
         AND 0 = ANY (pol.polroles)
         AND NOT has_function_privilege('anon', proc.oid, 'EXECUTE')
     )
     OR (SELECT count(*)
       FROM pg_policies
       WHERE schemaname = 'public'
         AND policyname = ANY (ARRAY[
           'sicoob_anon_cms_banners_select',
           'sicoob_anon_cms_sections_select',
           'newsletter_anon_signup',
           'sicoob_anon_product_categories_select'
         ])
         AND roles = ARRAY['anon']::name[]
         AND permissive = 'PERMISSIVE') <> 4
     OR (SELECT count(*)
       FROM pg_policies
       WHERE schemaname = 'public'
         AND tablename = 'sicoob_rls_audit_logs') <> 1
     OR NOT EXISTS (
       SELECT 1
       FROM pg_policies
       WHERE schemaname = 'public'
         AND tablename = 'sicoob_rls_audit_logs'
         AND policyname = 'Devs consultam auditoria RLS'
         AND roles = ARRAY['authenticated']::name[]
         AND cmd = 'SELECT'
         AND qual LIKE '%can_view_audit_logs%'
     )
     OR has_table_privilege('anon', 'public.sicoob_rls_audit_logs', 'SELECT')
     OR NOT EXISTS (
       SELECT 1
       FROM pg_trigger AS t
       JOIN pg_proc AS p ON p.oid = t.tgfoid
       WHERE t.tgrelid = 'public.catalog_marketing_terms'::regclass
         AND t.tgname = 'preserve_catalog_marketing_term_authorship'
         AND NOT t.tgisinternal
         AND t.tgenabled = 'O'
         AND p.proname = 'preserve_catalog_marketing_term_authorship'
         AND NOT p.prosecdef
         AND p.proconfig @> ARRAY['search_path=""']::text[]
         AND p.prosrc LIKE '%NEW.created_by IS DISTINCT FROM OLD.created_by%'
         AND p.prosrc LIKE '%NEW.updated_by := (SELECT auth.uid())%'
         AND NOT has_function_privilege('anon', p.oid, 'EXECUTE')
         AND NOT has_function_privilege('authenticated', p.oid, 'EXECUTE')
     )
     OR NOT EXISTS (
       SELECT 1
       FROM pg_policies
       WHERE schemaname = 'public'
         AND tablename = 'catalog_marketing_terms'
         AND policyname = 'Curadores inserem termos de marketing'
         AND roles = ARRAY['authenticated']::name[]
         AND cmd = 'INSERT'
         AND with_check LIKE '%created_by%auth.uid()%'
     )
     OR COALESCE((SELECT
       NOT p.prosecdef
       OR NOT (p.proconfig @> ARRAY['search_path=pg_catalog, public']::text[])
       OR has_function_privilege('anon', p.oid, 'EXECUTE')
       OR has_function_privilege('authenticated', p.oid, 'EXECUTE')
       OR NOT has_function_privilege('service_role', p.oid, 'EXECUTE')
       OR p.prosrc NOT LIKE '%ORDER BY ranked.score DESC%'
       FROM pg_proc AS p
       WHERE p.oid = to_regprocedure(
         'public.search_products_semantic(text,jsonb,integer)'
       )), true)
     OR NOT EXISTS (
       SELECT 1
       FROM pg_policies
       WHERE schemaname = 'public'
         AND tablename = 'pa_budgets'
         AND policyname = 'pa_budgets_anon_deny'
         AND permissive = 'RESTRICTIVE'
         AND roles = ARRAY['anon']::name[]
         AND cmd = 'ALL'
         AND qual = 'false'
         AND with_check = 'false'
     )
     OR NOT EXISTS (
       SELECT 1
       FROM pg_constraint
       WHERE conrelid = 'public.favorite_items'::regclass
         AND conname = 'favorite_items_list_product_variant_key'
         AND contype = 'u'
         AND pg_get_constraintdef(oid)
           = 'UNIQUE NULLS NOT DISTINCT (list_id, product_id, variant_id)'
     )
     OR to_regclass('public.idx_favorite_items_unique') IS NOT NULL`)}
${notificationGuard}COMMIT;`;
}

// A guarda do lote nasce de uma única cadeia de cláusulas ligadas por "OR": assim, quando
// ela dispara, a mensagem não diz qual cláusula derrubou o lote. Aqui a cadeia é cortada nos
// "OR" de primeiro nível e cada cláusula vira um IF que registra seu índice na mensagem final,
// avaliado no mesmo ponto do lote (depois das migrations pendentes) em que a guarda roda.
// Os corpos de função embutidos (dollar-quoted) também têm "OR" indentado igual: por isso o
// corte segue o mesmo léxico de stripNonCode (strings, E-strings, identificadores e dollar
// quotes) e só separa fora de aspas e fora de parênteses.
export function sanitizeContractChain(chain) {
  let clean = "";
  let index = 0;
  while (index < chain.length) {
    const char = chain[index];
    const pair = chain.slice(index, index + 2);
    if (pair === "--") {
      // Preserva a quebra de linha: é ela que marca o separador da próxima cláusula.
      const next = chain.indexOf("\n", index);
      index = next < 0 ? chain.length : next;
      continue;
    }
    if (pair === "/*") {
      const end = chain.indexOf("*/", index + 2);
      clean += " ";
      index = end < 0 ? chain.length : end + 2;
      continue;
    }
    if (char === "'" || char === '"') {
      const quote = char;
      const isEscapeString = quote === "'"
        && /[Ee]/.test(chain[index - 1] ?? "")
        && !/[A-Za-z0-9_$]/.test(chain[index - 2] ?? " ");
      clean += char;
      index += 1;
      while (index < chain.length) {
        if (isEscapeString && chain[index] === "\\") {
          clean += chain.slice(index, index + 2);
          index += 2;
          continue;
        }
        if (chain[index] === quote) {
          if (chain[index + 1] === quote) {
            clean += chain.slice(index, index + 2);
            index += 2;
            continue;
          }
          clean += quote;
          index += 1;
          break;
        }
        clean += chain[index];
        index += 1;
      }
      continue;
    }
    const dollarTag = chain.slice(index).match(/^\$[A-Za-z_]*[A-Za-z0-9_]*\$/);
    if (dollarTag) {
      const end = chain.indexOf(dollarTag[0], index + dollarTag[0].length);
      const stop = end < 0 ? chain.length : end + dollarTag[0].length;
      clean += chain.slice(index, stop);
      index = stop;
      continue;
    }
    clean += char;
    index += 1;
  }
  return clean;
}

function splitContractClauses(chain) {
  const clean = sanitizeContractChain(chain);
  const clauses = [];
  let start = 0;
  let depth = 0;
  let index = 0;
  while (index < clean.length) {
    const char = clean[index];
    if (char === "'" || char === '"') {
      const quote = char;
      const isEscapeString = quote === "'"
        && /[Ee]/.test(clean[index - 1] ?? "")
        && !/[A-Za-z0-9_$]/.test(clean[index - 2] ?? " ");
      index += 1;
      while (index < clean.length) {
        if (isEscapeString && clean[index] === "\\") { index += 2; continue; }
        if (clean[index] === quote) {
          if (clean[index + 1] === quote) { index += 2; continue; }
          index += 1;
          break;
        }
        index += 1;
      }
      continue;
    }
    const dollarTag = clean.slice(index).match(/^\$[A-Za-z_]*[A-Za-z0-9_]*\$/);
    if (dollarTag) {
      const end = clean.indexOf(dollarTag[0], index + dollarTag[0].length);
      index = end < 0 ? clean.length : end + dollarTag[0].length;
      continue;
    }
    if (char === "(" || char === "[") { depth += 1; index += 1; continue; }
    if (char === ")" || char === "]") { depth -= 1; index += 1; continue; }
    if (depth === 0 && clean.startsWith("\n     OR ", index)) {
      clauses.push(clean.slice(start, index));
      index += "\n     OR ".length;
      start = index;
      continue;
    }
    index += 1;
  }
  clauses.push(clean.slice(start));
  return clauses.map((clause) => clause.trim()).filter(Boolean);
}

const CONTRACT_GUARD_MESSAGE = "O contrato crítico não foi produzido; lote cancelado.";

function contractClauseLabel(index) {
  return `c${String(index + 1).padStart(2, "0")}`;
}

export function renderContractGuard(chain) {
  const clauses = splitContractClauses(chain);
  if (!clauses.length) {
    throw new Error("Guarda de contrato sem cláusulas; lote não pode ser montado.");
  }
  // Cada cláusula roda em subtransação própria: uma cláusula que não pode nem ser
  // avaliada (objeto ausente, coluna inexistente) entra na lista como falha com o
  // SQLSTATE, em vez de abortar o lote no primeiro erro e esconder as demais.
  const checks = clauses.map((clause, index) => [
    "  BEGIN",
    `    IF (${clause}) THEN`,
    `      falhas := falhas || '${contractClauseLabel(index)}'::text;`,
    "    END IF;",
    "  EXCEPTION WHEN OTHERS THEN",
    `    falhas := falhas || ('${contractClauseLabel(index)}:' || SQLSTATE)::text;`,
    "  END;",
  ].join("\n"));
  return [
    "DO $sicoob_contract_guard$",
    "DECLARE",
    "  falhas text[] := ARRAY[]::text[];",
    "BEGIN",
    ...checks,
    "  IF COALESCE(array_length(falhas, 1), 0) > 0 THEN",
    `    RAISE EXCEPTION '${CONTRACT_GUARD_MESSAGE} Cláusulas falhando: %.'`,
    "      , array_to_string(falhas, ', ');",
    "  END IF;",
    "END;",
    "$sicoob_contract_guard$;",
  ].join("\n");
}

const CONTRACT_GUARD_BLOCK = /\nDO \$sicoob_contract_guard\$([\s\S]*?)\$sicoob_contract_guard\$;/;
const CONTRACT_GUARD_CLAUSES = /\n {4}IF \(([\s\S]*?)\) THEN\n {6}falhas := falhas \|\| 'c(\d{2})'::text;\n {4}END IF;/g;

export function extractContractGuardClauses(batchSql) {
  const block = CONTRACT_GUARD_BLOCK.exec(batchSql);
  if (!block) return [];
  const declaradas = block[1].match(/falhas := falhas \|\| 'c\d{2}'::text;/g) ?? [];
  const found = new Map();
  for (const matched of block[1].matchAll(CONTRACT_GUARD_CLAUSES)) {
    const index = Number(matched[2]);
    if (found.has(index)) throw new Error(`Cláusula c${matched[2]} repetida na guarda de contrato.`);
    found.set(index, matched[1].trim());
  }
  if (found.size !== declaradas.length) {
    throw new Error(`Guarda de contrato ilegível: ${declaradas.length} cláusulas declaradas, ${found.size} extraídas.`);
  }
  const indexes = [...found.keys()].sort((left, right) => left - right);
  indexes.forEach((index, position) => {
    if (index !== position + 1) throw new Error("Guarda de contrato fora de sequência; lote inválido.");
  });
  return indexes.map((index) => found.get(index));
}

function reportFailingContractClauses(error, clauses) {
  const message = error instanceof Error ? error.message : String(error);
  const matched = /Cláusulas falhando: ([^.]+)\./.exec(message);
  if (!matched) return;
  for (const item of matched[1].split(",")) {
    const [label, estado] = item.trim().split(":");
    const index = Number(label.slice(1));
    const clause = clauses[index - 1];
    if (!Number.isInteger(index) || !clause) {
      console.error(`[guarda] ${item.trim()} sem cláusula correspondente no lote.`);
      continue;
    }
    const sufixo = estado ? ` (SQLSTATE ${estado})` : "";
    console.error(`[guarda] ${label}${sufixo} falha: ${clause.replace(/\s+/g, " ").slice(0, 600)}`);
  }
}

async function main() {
  const mode = process.argv[2];
  if (!new Set(["--verify-files", "--check", "--apply", "--require-applied"]).has(mode)) {
    throw new Error("Uso: apply-sicoob-migrations.mjs --verify-files|--check|--apply|--require-applied");
  }

  const targets = loadAuthorizedTargets();
  if (mode === "--verify-files") {
    console.log(JSON.stringify({
      project_ref: PROJECT_REF,
      authorized: targets.map(({ version, name, sha256: hash }) => ({ version, name, sha256: hash })),
      mutation: false,
    }, null, 2));
    return;
  }

  validateGitHubRef();
  if (!process.env.SUPABASE_ACCESS_TOKEN) {
    process.env.SUPABASE_DB_URL = validateEnvironment(process.env.SUPABASE_DB_URL);
  }
  const client = await createSupabaseSqlClient({
    projectRef: PROJECT_REF,
    readOnly: mode !== "--apply",
    applicationName: "sicoob-allowlisted-migrations",
  });

  await client.connect();
  try {
    const before = await readApplied(client, targets);
    validateLedger(targets, before);
    const pending = targets.filter((target) => !before.has(target.version));
    console.log(JSON.stringify({
      project_ref: PROJECT_REF,
      authorized: targets.map(({ version, name, sha256: hash }) => ({ version, name, sha256: hash })),
      applied: [...before.keys()],
      pending: pending.map((target) => target.version),
      mutation: mode === "--apply",
    }, null, 2));

    if (mode === "--check") return;
    if (mode === "--require-applied") {
      if (pending.length) throw new Error(`Migrations autorizadas ainda pendentes: ${pending.map((item) => item.version).join(", ")}`);
      await validateContract(client, targets);
      console.log("Contrato e ledger das migrations autorizadas estão reconciliados.");
      return;
    }

    if (client.transport === "management-api") {
      if (pending.length) {
        const batch = buildManagementApiBatch(targets, before);
        const clauses = extractContractGuardClauses(batch);
        try {
          await client.query(batch);
        } catch (error) {
          reportFailingContractClauses(error, clauses);
          throw error;
        }
      } else {
        console.log("Todas as migrations autorizadas já estavam aplicadas; nenhuma escrita executada.");
      }
    } else {
      await client.query("BEGIN");
      try {
        await client.query("SELECT pg_advisory_xact_lock(hashtext('sicoob-allowlisted-migrations'))");
        const current = await readApplied(client, targets);
        validateLedger(targets, current);
        for (const target of targets) {
          if (current.has(target.version)) {
            console.log(`Migration ${target.version} já registrada; nenhuma escrita executada.`);
            continue;
          }
          await client.query(target.sql);
          await client.query(
            `INSERT INTO supabase_migrations.schema_migrations(version, statements, name)
             VALUES ($1, $2::text[], $3)`,
            [target.version, [target.sql], target.name],
          );
          console.log(`Migration ${target.version} preparada na transação allowlisted.`);
        }
        const prepared = await readApplied(client, targets);
        validateLedger(targets, prepared);
        await validateContract(client, targets);
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
    }

    const after = await readApplied(client, targets);
    validateLedger(targets, after);
    const missing = targets.filter((target) => !after.has(target.version));
    if (missing.length) throw new Error(`Ledger não registrou: ${missing.map((item) => item.version).join(", ")}`);
    await validateContract(client, targets);
    console.log("Aplicação allowlisted concluída; contrato remoto validado.");
  } finally {
    await client.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(`[migrations] ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  });
}
