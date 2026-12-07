-- EDG-22: ninguem criava linhas em notification_digests.
--
-- Causa raiz: a UI grava digest_enabled/digest_frequency em
-- notification_preferences, e dispatch-notification-queue sabe envia-las
-- (queue-runner.ts), mas NADA gera o resumo. Resultado em producao:
-- notification_digests = 0 linhas desde sempre. O usuario ligava o resumo
-- diario e nunca recebia e-mail nenhum.
--
-- Esta RPC monta o resumo de cada usuario que ligou a preferencia: junta as
-- notificacoes nao lidas desde a ultima janela (24h no diario, 7 dias no
-- semanal) e grava uma linha 'pending' em notification_digests. O worker que
-- ja existe faz o resto (agrupa, respeita canais e marca como sent).

CREATE OR REPLACE FUNCTION public.build_pending_digests()
RETURNS TABLE (digests_criados integer, usuarios_avaliados integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_criados integer := 0;
  v_avaliados integer := 0;
  v_linha record;
  v_itens jsonb;
  v_assunto text;
BEGIN
  FOR v_linha IN
    SELECT
      p.user_id,
      p.digest_frequency,
      CASE WHEN p.digest_frequency = 'weekly' THEN now() - interval '7 days'
           ELSE now() - interval '24 hours' END AS janela
    FROM public.notification_preferences p
    WHERE p.digest_enabled IS TRUE
      -- nao empilhar resumos: se ja existe um pendente, espera o envio
      AND NOT EXISTS (
        SELECT 1 FROM public.notification_digests d
        WHERE d.user_id = p.user_id AND d.status IN ('pending', 'processing')
      )
  LOOP
    v_avaliados := v_avaliados + 1;

    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'id', n.id,
          'title', n.title,
          'message', n.message,
          'action_url', COALESCE(n.action_url, '')
        )
        ORDER BY n.created_at DESC
      ),
      '[]'::jsonb
    )
    INTO v_itens
    FROM public.workspace_notifications n
    WHERE n.user_id = v_linha.user_id
      AND n.is_read IS FALSE
      AND n.created_at >= v_linha.janela;

    -- sem novidade na janela nao se manda e-mail vazio
    IF jsonb_array_length(v_itens) = 0 THEN
      CONTINUE;
    END IF;

    v_assunto := CASE v_linha.digest_frequency
      WHEN 'weekly' THEN 'Resumo semanal de notificacoes'
      ELSE 'Resumo diario de notificacoes'
    END;

    INSERT INTO public.notification_digests (
      user_id, subject, content_data, status, scheduled_for
    ) VALUES (
      v_linha.user_id, v_assunto, v_itens, 'pending', now()
    );

    v_criados := v_criados + 1;
  END LOOP;

  RETURN QUERY SELECT v_criados, v_avaliados;
END;
$$;

REVOKE ALL ON FUNCTION public.build_pending_digests() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.build_pending_digests() TO service_role;

-- O produtor sozinho nao resolve: nada chamava `send-digest` em producao, e o
-- proprio comentario do codigo dizia "chamada pelo pg_cron
-- (digest-notifications)" sem que o job existisse. `cron.job` medido em
-- 07/12/2026 tinha apenas `notification-queue-dispatch` e
-- `cleanup-old-notifications` — `notification_digests` seguia em 0.
--
-- Mesmo padrao de `dispatch_notification_queue`: RPC SECURITY DEFINER le URL e
-- segredo do Vault, sem credencial no texto do job, e WARNING (sem quebra)
-- quando os segredos nao existem.

CREATE OR REPLACE FUNCTION public.dispatch_digest_notifications()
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
    RAISE WARNING 'Resumo de notificacoes nao configurado no Vault';
    RETURN NULL;
  END IF;

  SELECT net.http_post(
    url := v_project_url || '/functions/v1/send-digest',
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

REVOKE ALL ON FUNCTION public.dispatch_digest_notifications() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dispatch_digest_notifications() TO service_role;

COMMENT ON FUNCTION public.dispatch_digest_notifications() IS
'Monta os resumos pendentes (build_pending_digests via send-digest) uma vez por dia; le URL e segredo do Vault a cada execucao.';

DO $block$
BEGIN
  PERFORM cron.unschedule(jobid)
  FROM cron.job
  WHERE jobname = 'digest-notifications';
END
$block$;

-- 08:00 UTC: a janela diaria e de 24h e o despachante de fila roda a cada 5
-- minutos, entao o resumo sai poucos minutos depois de ser criado.
SELECT cron.schedule(
  'digest-notifications',
  '0 8 * * *',
  $cron$SELECT public.dispatch_digest_notifications();$cron$
);

DO $assert$
DECLARE
  v_job integer;
BEGIN
  SELECT count(*) INTO v_job
  FROM cron.job
  WHERE jobname = 'digest-notifications';

  IF v_job <> 1 THEN
    RAISE EXCEPTION 'Job digest-notifications nao foi agendado (encontrado %)', v_job;
  END IF;
END
$assert$;

-- Rollback: DROP FUNCTION IF EXISTS public.build_pending_digests();
-- SELECT cron.unschedule('digest-notifications');
-- DROP FUNCTION IF EXISTS public.dispatch_digest_notifications();
