-- 08-OK-36 / 08-OK-37 / VAR-137 / VAR-140: os tres crons de hardening nunca
-- existiram em producao.
--
-- Por que e arquivo novo e nao a edicao de 20261218250000: aquele arquivo ja
-- esta mesclado e `scripts/check-migration-immutability.mjs` barra edicao. Alem
-- disso o cabecalho dele afirma que `snapshot_hardening_status`,
-- `notify_hardening_regression`, `auto_block_extreme_offenders` e a tabela
-- `hardening_health_snapshots` nunca teriam chegado ao banco — o que e FALSO e
-- esta corrigido aqui:
--
--   * `hardening_health_snapshots` nasce em 20260419125044 (era Lovable);
--   * `snapshot_hardening_status` e `notify_hardening_regression` sao recriadas
--     em 20261207370000 e 20261213060000 (ambas no ledger);
--   * `auto_block_extreme_offenders` e recriada em 20261008010000 (no ledger).
--
-- As funcoes existem. O que nunca existiu foram os jobs, e o efeito real e:
--   * `hardening_health_snapshots` sem linha nova -> HardeningTrendChart fica
--     sem serie recente;
--   * `notify_hardening_regression()` nunca roda -> regressao de hardening nao
--     alerta ninguem;
--   * bloqueio automatico de IP com >=30 ofensas/h nunca dispara, embora a tela
--     de Auto-defesa afirme que esta ativa.
--
-- Horarios e comandos sao exatamente os das migrations originais
-- (20260419125044). `cleanup-security-logs`, o 4o job que a funcao checa
-- (DB-32), ja esta agendado por 20260916120000 e nao e tocado aqui.

DO $agenda$
DECLARE
  v_faltando text;
BEGIN
  -- Falha cedo e nomeando a funcao, em vez de estourar dentro do cron.schedule.
  SELECT string_agg(f, ', ') INTO v_faltando
  FROM unnest(ARRAY[
    'snapshot_hardening_status',
    'notify_hardening_regression',
    'auto_block_extreme_offenders'
  ]) AS f
  WHERE NOT EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = f
  );

  IF v_faltando IS NOT NULL THEN
    RAISE EXCEPTION 'DB-32: funcao(oes) ausente(s) no banco: %', v_faltando;
  END IF;

  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'snapshot-hardening-daily') THEN
    PERFORM cron.unschedule('snapshot-hardening-daily');
  END IF;
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'hardening-regression-check-daily') THEN
    PERFORM cron.unschedule('hardening-regression-check-daily');
  END IF;
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'auto-block-extreme-offenders') THEN
    PERFORM cron.unschedule('auto-block-extreme-offenders');
  END IF;
END
$agenda$;

-- Snapshot diario dos controles de seguranca, logo antes do check de regressao.
SELECT cron.schedule(
  'snapshot-hardening-daily',
  '5 4 * * *',
  $cron$ SELECT public.snapshot_hardening_status(); $cron$
);

-- Check de regressao sobre o snapshot do dia.
SELECT cron.schedule(
  'hardening-regression-check-daily',
  '15 4 * * *',
  $cron$ SELECT public.notify_hardening_regression(); $cron$
);

-- Bloqueio automatico de IPs com >=30 ofensas/h: a cada 15 min.
SELECT cron.schedule(
  'auto-block-extreme-offenders',
  '*/15 * * * *',
  $cron$ SELECT public.auto_block_extreme_offenders(); $cron$
);
