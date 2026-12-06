-- DB-34: process_export_queue_v3() marca o job como "completed" sem gerar
-- arquivo nenhum (o proprio corpo diz "Simulacao de conclusao"). Quem baixa o
-- export recebe um job concluido sem arquivo.
--
-- O caminho real e a edge function process-batch-export, que faz o upload no
-- bucket "exports" e preenche file_path antes de concluir. A v3 nao e chamada
-- por nenhum codigo (so aparece em types.ts gerado) nem por cron: o job
-- "process-export-queue" roda dispatch_sicoob_export_worker(). Medido em
-- 06/12/2026: 0 linhas em export_jobs.
--
-- Nao removemos a funcao (migration mesclada e imutavel). Fechamos o EXECUTE
-- para que ninguem a use por engano no futuro.
REVOKE ALL ON FUNCTION public.process_export_queue_v3() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.process_export_queue_v3() FROM anon;
REVOKE ALL ON FUNCTION public.process_export_queue_v3() FROM authenticated;
REVOKE ALL ON FUNCTION public.process_export_queue_v3() FROM service_role;

COMMENT ON FUNCTION public.process_export_queue_v3() IS
  'DEPRECATED (DB-34): stub que marcava o job concluido sem gerar arquivo. '
  'Use a edge function process-batch-export. EXECUTE revogado em 2026-12-06.';
