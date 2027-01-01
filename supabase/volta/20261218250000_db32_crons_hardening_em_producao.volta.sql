-- Desfazer de 20261218250000_db32_crons_hardening_em_producao.sql (DB-32).
-- Volta ao estado anterior: os tres jobs de hardening deixam de existir. As
-- funcoes que eles chamam (snapshot_hardening_status,
-- notify_hardening_regression, auto_block_extreme_offenders) NAO sao apagadas:
-- elas existem na main desde antes desta migration e outras telas as leem.
-- O job cleanup-security-logs nao e tocado por esta migration nem aqui.
\set ON_ERROR_STOP on
BEGIN;

SELECT cron.unschedule('auto-block-extreme-offenders') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'auto-block-extreme-offenders');
SELECT cron.unschedule('hardening-regression-check-daily') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'hardening-regression-check-daily');
SELECT cron.unschedule('snapshot-hardening-daily') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'snapshot-hardening-daily');

COMMIT;