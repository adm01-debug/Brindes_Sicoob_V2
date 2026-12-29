-- VAR-102 (rede de seguranca dos crons): as edges de vigilancia de preco, fila e
-- relatorios agendados existem desde as ondas de 2026-11/12, mas nem todas
-- tinham `cron.schedule`. Varias ja foram agendadas depois; esta migration
-- garante que o que ficou de fora volte se alguem remover o job no painel.
--
-- Por que e arquivo novo e nao a edicao de 20261218240000: aquele arquivo ja
-- esta mesclado, e `scripts/check-migration-immutability.mjs` barra edicao de
-- migration existente. O Supabase rastreia migration aplicada por NOME, entao
-- editar o arquivo antigo faria o banco nao reaplicar nada (ver o cabecalho do
-- proprio verificador, caso real da PR #7 em 2026-09-13).
--
-- Medido em 23/12/2026 antes de escrever isto:
--
--   JA agendadas em 20261201220000 (job `sicoob-price-watchers`, 40 5 * * *):
--     comparison-price-watcher, favorites-watcher, collections-watcher
--     -> `dispatch_sicoob_price_watchers()` dispara as tres na ordem certa
--        (comparison grava o ponto do dia em `price_history` antes de os outros
--        dois compararem preco).
--
--   Redundantes, decisao ja tomada e documentada em 20261202013000:
--     process-queue              -> o unico efeito e cleanup_old_notifications(),
--                                   que o job `cleanup-old-notifications` roda
--                                   direto no banco.
--     process-scheduled-reports  -> segunda implementacao de send-scheduled-reports
--                                   (job `scheduled-reports-worker`); agendar as
--                                   duas enviaria o mesmo relatorio duas vezes.
--     cleanup-notifications      -> equivalente a cleanup_old_notifications(),
--                                   ja no job `cleanup-old-notifications` (30 3 * * *).
--
-- Ou seja: agendar as seis em bloco, como fazia a primeira redacao de VAR-102,
-- criaria execucao dupla. Aqui nao se cria job novo nenhum; so se confere, sem
-- erro e sem duplicar, que o despachante dos watchers existe e esta agendado.

DO $verifica$
DECLARE
  v_jobs integer;
  v_fn   integer;
BEGIN
  SELECT count(*) INTO v_fn
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'dispatch_sicoob_price_watchers';

  IF v_fn = 0 THEN
    RAISE WARNING 'VAR-102: dispatch_sicoob_price_watchers ausente; watchers de preco sem despachante';
    RETURN;
  END IF;

  SELECT count(*) INTO v_jobs FROM cron.job WHERE jobname = 'sicoob-price-watchers';

  IF v_jobs = 0 THEN
    PERFORM cron.schedule(
      'sicoob-price-watchers',
      '40 5 * * *',
      $cron$SELECT public.dispatch_sicoob_price_watchers();$cron$
    );
    RAISE NOTICE 'VAR-102: job sicoob-price-watchers recriado';
  ELSE
    RAISE NOTICE 'VAR-102: job sicoob-price-watchers ja presente (%), sem duplicar', v_jobs;
  END IF;
END
$verifica$;
