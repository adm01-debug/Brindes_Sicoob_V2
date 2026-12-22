-- 08-OK-36 / 08-OK-37 / VAR-137 / VAR-140: os três crons de hardening ficaram
-- pendentes em produção. As funções existem no banco (`snapshot_hardening_status`,
-- `notify_hardening_regression`, `auto_block_extreme_offenders`), mas os jobs
-- foram criados nas migrations Lovable de 19/04/2026
-- (20260419121414, 20260419125044), que nunca entraram no ledger nem foram
-- aplicadas no projeto oficial. Consequências reais hoje:
--
--   * `hardening_health_snapshots` tem 0 linhas → o gráfico de tendência de
--     segurança (HardeningTrendChart) renderiza vazio;
--   * `notify_hardening_regression()` nunca roda → regressão de hardening não
--     alerta ninguém;
--   * o bloqueio automático de IPs agressores (>=30 ofensas/h) nunca dispara,
--     embora a tela de Auto-defesa afirme que está ativa.
--
-- Os horários e os comandos são exatamente os das migrations originais; a
-- diferença é que aqui a operação é idempotente e roda no projeto oficial.
-- `cleanup-security-logs` (o 4º job que a função checa, DB-32) já está agendado
-- por 20260916120000, então não é tocado aqui.

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'snapshot-hardening-daily') THEN
    PERFORM cron.unschedule('snapshot-hardening-daily');
  END IF;
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'hardening-regression-check-daily') THEN
    PERFORM cron.unschedule('hardening-regression-check-daily');
  END IF;
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'auto-block-extreme-offenders') THEN
    PERFORM cron.unschedule('auto-block-extreme-offenders');
  END IF;
END $$;

-- Snapshot diário dos controles de segurança, logo antes do check de regressão.
SELECT cron.schedule(
  'snapshot-hardening-daily',
  '5 4 * * *',
  $cron$ SELECT public.snapshot_hardening_status(); $cron$
);

-- Check de regressão sobre o snapshot do dia.
SELECT cron.schedule(
  'hardening-regression-check-daily',
  '15 4 * * *',
  $cron$ SELECT public.notify_hardening_regression(); $cron$
);

-- Bloqueio automático de IPs com >=30 ofensas/h: a cada 15 min.
SELECT cron.schedule(
  'auto-block-extreme-offenders',
  '*/15 * * * *',
  $cron$ SELECT public.auto_block_extreme_offenders(); $cron$
);