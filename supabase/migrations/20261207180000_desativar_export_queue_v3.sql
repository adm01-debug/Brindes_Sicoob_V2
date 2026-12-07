-- DB-34: process_export_queue_v3() marcava o job como 'completed' sem gerar arquivo.
--
-- Causa raiz: o corpo da funcao faz UPDATE status='completed' com o comentario
-- literal "Simulacao de conclusao (o processamento real PDF/Excel seria
-- assincrono)". Quem chamasse /rpc/process_export_queue_v3 via os pedidos de
-- exportacao aparecerem como prontos e o arquivo nunca existir -- o cliente
-- clicava em download e recebia 404.
--
-- O processador real e a edge `process-batch-export`, que grava o arquivo no
-- bucket `exports` antes de marcar 'completed'. A funcao antiga nao e chamada
-- por cron, edge ou UI (verificado no repo), mas continua existindo no banco e
-- responde pela API. Aqui ela passa a recusar execucao em vez de mentir.
--
-- O conteudo anterior fica preservado em comentario para quem precisar
-- reconstruir o historico; o rollback restaura a versao simulada.

CREATE OR REPLACE FUNCTION "public"."process_export_queue_v3"() RETURNS "void"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$
BEGIN
  RAISE EXCEPTION
    'process_export_queue_v3 foi desativada (DB-34): nao gera arquivo. Use a edge process-batch-export.'
    USING ERRCODE = 'feature_not_supported';
END;
$$;

REVOKE ALL ON FUNCTION public.process_export_queue_v3() FROM PUBLIC, anon, authenticated;

COMMENT ON FUNCTION public.process_export_queue_v3() IS
  'Desativada (DB-34): versao anterior marcava export_jobs como completed sem gerar arquivo. Use a edge process-batch-export.';

-- Rollback (restaura a versao simulada, NAO recomendado):
--   CREATE OR REPLACE FUNCTION public.process_export_queue_v3() RETURNS void
--   LANGUAGE plpgsql SET search_path TO 'public' AS $fn$
--   DECLARE job RECORD;
--   BEGIN
--     FOR job IN (SELECT * FROM public.export_jobs
--                 WHERE status IN ('pending','failed') AND attempts < 3
--                 ORDER BY created_at ASC FOR UPDATE SKIP LOCKED) LOOP
--       UPDATE public.export_jobs SET status='processing', attempts=attempts+1, updated_at=now() WHERE id=job.id;
--       UPDATE public.export_jobs SET status='completed', updated_at=now() WHERE id=job.id;
--     END LOOP;
--   END; $fn$;
