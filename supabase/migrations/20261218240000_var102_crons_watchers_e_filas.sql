-- VAR-102: as edges de vigilancia, fila e relatorios agendados existem desde
-- as ondas de 2026-11/12, mas nem todas tinham `cron.schedule`.
--
-- Revisao de 23/12/2026 (esta versao): a primeira redacao desta migration
-- agendava as seis rotinas em bloco. Tres delas entretanto ja estavam cobertas
-- por migrations aplicadas, e agenda-las aqui executaria o mesmo trabalho duas
-- vezes — o que a propria 20261202013000 mediu e documentou:
--
--   ja agendadas em 20261201220000 (job `sicoob-price-watchers`, 40 5 * * *):
--     comparison-price-watcher, favorites-watcher, collections-watcher
--     -> `dispatch_sicoob_price_watchers()` ja dispara as tres, na ordem certa
--        (comparison grava o ponto do dia em `price_history` antes de os outros
--        dois compararem preco).
--
--   redundantes, decisao de 20261202013000:
--     process-queue              -> o unico efeito e cleanup_old_notifications(),
--                                   que o job `cleanup-old-notifications` roda
--                                   direto no banco.
--     process-scheduled-reports  -> segunda implementacao de send-scheduled-reports
--                                   (job `scheduled-reports-worker`); agendar as
--                                   duas enviaria o mesmo relatorio duas vezes.
--     cleanup-notifications      -> equivalente a cleanup_old_notifications(),
--                                   ja no job `cleanup-old-notifications` (30 3 * * *).
--
-- Portanto esta migration NAO cria jobs novos: garante, de forma idempotente,
-- que o despachante dos watchers existe e esta agendado — se alguem remover o
-- job no painel, ele volta. Fica como rede de seguranca, nao como duplicata.
--
-- Sem `dispatch_internal_edge()` novo: o padrao vigente e um despachante por
-- rotina (`dispatch_sicoob_price_watchers`), com URL e segredo lidos do Vault a
-- cada execucao e WARNING sem quebra quando o Vault nao esta provisionado.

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
