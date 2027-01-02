# Cron (pg_cron)

Horários em UTC. Execuções recentes em `cron-runs.md`.

| id | nome | schedule | ativo | database | usuário | comando |
|---|---|---|---|---|---|---|
| 1 | ensure-admin-audit-log-partitions | `0 3 1 * *` | sim | postgres | postgres | `SELECT public.ensure_admin_audit_log_partitions(3)` |
| 2 | cleanup-rate-limits | `0 * * * *` | sim | postgres | postgres | `SELECT public.cleanup_rate_limits()` |
| 3 | cleanup-expired-step-up | `*/15 * * * *` | sim | postgres | postgres | `SELECT public.cleanup_expired_step_up()` |
| 5 | cleanup-expired-collection-trash | `0 3 * * *` | sim | postgres | postgres | `SELECT public.cleanup_expired_collection_trash()` |
| 6 | cleanup-expired-favorite-trash | `10 3 * * *` | sim | postgres | postgres | `SELECT public.cleanup_expired_favorite_trash()` |
| 7 | cleanup-expired-public-comparisons | `20 3 * * *` | sim | postgres | postgres | `SELECT public.cleanup_expired_public_comparisons()` |
| 8 | cleanup-old-notifications | `30 3 * * *` | sim | postgres | postgres | `SELECT public.cleanup_old_notifications()` |
| 9 | cleanup-security-logs | `40 3 * * *` | sim | postgres | postgres | `SELECT public.cleanup_security_logs()` |
| 10 | cleanup-webhook-logs | `50 3 * * *` | sim | postgres | postgres | `SELECT public.cleanup_webhook_logs()` |
| 12 | cleanup-discount-test-data | `10 4 * * *` | sim | postgres | postgres | `SELECT public.cleanup_discount_test_data()` |
| 17 | sicoob-approval-outbox-worker | `* * * * *` | sim | postgres | postgres | `SELECT public.dispatch_sicoob_approval_worker();` |
| 18 | sicoob-materialize-overdue-payments | `17 * * * *` | sim | postgres | postgres | `SELECT public.mark_overdue_sicoob_payments();` |
| 19 | sicoob-approval-outbox-retention | `23 3 * * *` | sim | postgres | postgres | `SELECT public.archive_sicoob_approval_deliveries();` |
| 20 | sicoob-approval-outbox-monitor | `*/2 * * * *` | sim | postgres | postgres | `SELECT public.monitor_sicoob_approval_worker();` |
| 23 | process-export-queue | `* * * * *` | sim | postgres | postgres | `SELECT public.dispatch_sicoob_export_worker();` |
| 26 | external-db-bridge-keepalive | `*/4 * * * *` | sim | postgres | postgres | `SELECT public.dispatch_sicoob_external_db_keepalive();` |
| 27 | connections-auto-test | `*/15 * * * *` | sim | postgres | postgres | `SELECT public.dispatch_sicoob_connections_auto_test();` |
| 37 | prune-cron-job-run-details | `17 3 * * *` | sim | postgres | postgres | `     DELETE FROM cron.job_run_details     WHERE end_time < now() - interval '7 days';   ` |
| 38 | sicoob-refresh-order-sla | `*/15 * * * *` | sim | postgres | postgres | `SELECT public.refresh_sicoob_order_sla_status();` |
| 39 | connections-health-check | `7,22,37,52 * * * *` | sim | postgres | postgres | `SELECT public.dispatch_sicoob_connections_health_check();` |
| 41 | scheduled-reports-worker | `*/10 * * * *` | sim | postgres | postgres | `SELECT public.dispatch_scheduled_reports();` |
| 42 | notification-queue-dispatch | `*/5 * * * *` | sim | postgres | postgres | `SELECT public.dispatch_notification_queue();` |
| 43 | sicoob-price-watchers | `40 5 * * *` | sim | postgres | postgres | `SELECT public.dispatch_sicoob_price_watchers();` |
| 44 | sicoob-quote-followup | `20 6 * * *` | sim | postgres | postgres | `SELECT public.dispatch_sicoob_quote_followup();` |
| 45 | sicoob-ownership-audit | `50 6 * * *` | sim | postgres | postgres | `SELECT public.dispatch_sicoob_ownership_audit();` |
| 47 | webhook-retry-failed | `*/10 * * * *` | sim | postgres | postgres | `SELECT public.retry_failed_webhook_deliveries();` |
| 62 | workspace-notification-alert-retention | `17 4 * * *` | sim | postgres | postgres | `SELECT public.cleanup_workspace_notification_alerts();` |
| 63 | sicoob-sincroniza-cadastros | `20 4 * * *` | sim | postgres | postgres | `SELECT public.dispatch_sincronizacao_cadastros()` |
| 64 | sicoob-seasonal-peak-reminders | `10 11 * * *` | sim | postgres | postgres | `SELECT public.dispatch_seasonal_peak_reminders();` |
| 65 | sicoob-monthly-health-report | `10 7 1 * *` | sim | postgres | postgres | `SELECT public.dispatch_sicoob_monthly_health_report();` |
| 68 | digest-notifications | `0 8 * * *` | sim | postgres | postgres | `SELECT public.dispatch_digest_notifications();` |
| 70 | sicoob-portal-health-probe | `*/5 * * * *` | sim | postgres | postgres | `SELECT public.probe_sicoob_portal_health();` |
| 71 | sicoob-portal-health-collect | `2-59/5 * * * *` | sim | postgres | postgres | `SELECT public.collect_sicoob_portal_health();` |
| 72 | sicoob-webhook-health | `*/15 * * * *` | sim | postgres | postgres | `SELECT public.check_webhook_delivery_health();` |
| 79 | expurgo-cache-insights-ia | `41 3 * * *` | sim | postgres | postgres | `     DELETE FROM public.ai_insights_cache     WHERE expires_at < now();   ` |
| 80 | limpar-pre-login-ip-checks | `17 * * * *` | sim | postgres | postgres | `SELECT public.limpar_pre_login_ip_checks();` |
| 82 | inbound-webhook-processor | `*/2 * * * *` | não | postgres | postgres | `SELECT public.dispatch_inbound_webhook_processor();` |
| 85 | quote-approval-evidence-key-rotation | `15 5 * * *` | sim | postgres | postgres | `SELECT public.checar_rotacao_chave_evidencia();` |
| 86 | sicoob-rls-denial-health | `*/15 * * * *` | sim | postgres | postgres | `SELECT public.check_rls_denials();` |
| 87 | sicoob-cron-job-health | `7 * * * *` | sim | postgres | postgres | `SELECT public.check_cron_jobs_failing();` |
| 88 | snapshot-hardening-daily | `5 4 * * *` | sim | postgres | postgres | ` SELECT public.snapshot_hardening_status(); ` |
| 89 | hardening-regression-check-daily | `15 4 * * *` | sim | postgres | postgres | ` SELECT public.notify_hardening_regression(); ` |
| 90 | auto-block-extreme-offenders | `*/15 * * * *` | sim | postgres | postgres | ` SELECT public.auto_block_extreme_offenders(); ` |
| 91 | sicoob-cron-dispatch-collect | `3-57/6 * * * *` | sim | postgres | postgres | `SELECT public.collect_cron_dispatch_results();` |
| 92 | expirar-orcamentos-vencidos | `15 3 * * *` | sim | postgres | postgres | `SELECT public.expirar_orcamentos_vencidos();` |
| 93 | sicoob-error-monitor | `4-59/5 * * * *` | sim | postgres | postgres | `SELECT public.record_error_monitor_run('cron', NULL);` |
