-- ADM-27: as preferências de notificação (canal, Não Perturbe, resumo diário)
-- eram gravadas na UI e nunca aplicadas. `send-notification` já gravava o que
-- deveria ser entregue depois em `scheduled_notifications` (DND) e
-- `notification_digests` (resumo), mas nenhum job lia essas tabelas — a
-- notificação ficava parada para sempre.
--
-- Esta migration agenda a edge function `dispatch-notification-queue`, que
-- respeita `notification_preferences` (e-mail; WhatsApp ainda depende de
-- credencial externa), sempre gravando também no sino do portal.
--
-- A função é despachada por RPC SECURITY DEFINER que lê URL e segredo do Vault,
-- seguindo `dispatch_scheduled_reports`: nenhuma credencial no texto do job e
-- WARNING (sem quebra) quando os segredos não existem.

CREATE OR REPLACE FUNCTION public.dispatch_notification_queue()
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, vault, net
AS $function$
DECLARE
  v_project_url text;
  v_internal_secret text;
  v_request_id bigint;
BEGIN
  SELECT decrypted_secret INTO v_project_url
  FROM vault.decrypted_secrets
  WHERE name = 'sicoob_project_url'
  ORDER BY updated_at DESC
  LIMIT 1;

  SELECT decrypted_secret INTO v_internal_secret
  FROM vault.decrypted_secrets
  WHERE name = 'sicoob_internal_function_secret'
  ORDER BY updated_at DESC
  LIMIT 1;

  v_project_url := rtrim(COALESCE(v_project_url, ''), '/');
  IF v_project_url !~ '^https://[a-z0-9-]+[.]supabase[.]co$'
     OR length(COALESCE(v_internal_secret, '')) NOT BETWEEN 32 AND 512 THEN
    RAISE WARNING 'Fila de notificações não configurada no Vault';
    RETURN NULL;
  END IF;

  SELECT net.http_post(
    url := v_project_url || '/functions/v1/dispatch-notification-queue',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-sicoob-internal-secret', v_internal_secret
    ),
    body := '{"trigger":"cron"}'::jsonb,
    timeout_milliseconds := 30000
  ) INTO v_request_id;

  RETURN v_request_id;
END
$function$;

REVOKE ALL ON FUNCTION public.dispatch_notification_queue() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dispatch_notification_queue() TO service_role;

COMMENT ON FUNCTION public.dispatch_notification_queue() IS
'Despacha Não Perturbe e resumo agendados para a Edge Function dispatch-notification-queue; lê URL e segredo do Vault a cada execução.';

-- Índices para o despachante não varrer a tabela inteira a cada 5 minutos.
CREATE INDEX IF NOT EXISTS idx_scheduled_notifications_due
  ON public.scheduled_notifications (scheduled_for)
  WHERE status = 'scheduled';

CREATE INDEX IF NOT EXISTS idx_notification_digests_due
  ON public.notification_digests (scheduled_for)
  WHERE status = 'pending';

DO $block$
BEGIN
  PERFORM cron.unschedule(jobid)
  FROM cron.job
  WHERE jobname = 'notification-queue-dispatch';
END
$block$;

-- A cada 5 minutos: a janela de DND termina em horário cheio (padrão 08:00) e
-- o resumo é diário às 08:00, então 5 minutos é o atraso máximo percebido.
SELECT cron.schedule(
  'notification-queue-dispatch',
  '*/5 * * * *',
  $cron$SELECT public.dispatch_notification_queue();$cron$
);

DO $assert$
DECLARE
  v_job integer;
BEGIN
  SELECT count(*) INTO v_job
  FROM cron.job
  WHERE jobname = 'notification-queue-dispatch';

  IF v_job <> 1 THEN
    RAISE EXCEPTION 'Job notification-queue-dispatch não foi agendado (encontrado %)', v_job;
  END IF;
END
$assert$;

-- Rollback (documentado por exigência de CONTRIBUTING.md)
--
-- SELECT cron.unschedule('notification-queue-dispatch');
-- DROP FUNCTION IF EXISTS public.dispatch_notification_queue();
-- DROP INDEX IF EXISTS public.idx_scheduled_notifications_due;
-- DROP INDEX IF EXISTS public.idx_notification_digests_due;
--
-- Reverter é seguro: a função só enfileira chamadas HTTP e os índices são
-- auxiliares. As linhas pendentes em `scheduled_notifications` e
-- `notification_digests` permanecem e voltam a ser despachadas quando o job
-- for reagendado — nada é apagado.
