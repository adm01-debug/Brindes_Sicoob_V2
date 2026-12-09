-- Retenção para alerta técnico em `public.workspace_notifications`.
--
-- Por que existe: a tabela chegou a 89.098 linhas, das quais **5** eram
-- notificação de negócio. O resto era alerta técnico sem limite nenhum. Medido
-- em produção (`cfmzkthhgliqelozlmwu`) em 02/12/2026, antes da limpeza:
--
--   category          source                      linhas
--   integrations      connections-health-check     79.561
--   access_denied     (sem source)                  8.840
--   security          (sem source)                    681
--   orders / pedidos  (negócio)                         5
--
-- A separação é limpa: `integrations`, `access_denied` e `security` são alerta
-- técnico; `orders` e `pedidos` são negócio. Esta migration cria retenção só
-- para as três primeiras e **nunca** toca em notificação de negócio.
--
-- O `cleanup-notifications` existente não alcança esse ruído: ele apaga
-- notificação **lida** com mais de 90 dias, e as 89 mil estavam `is_read = false`
-- com 8 dias de idade.
--
-- Duas regras, as duas necessárias:
--
--   1. teto por assunto: guarda as 5 mais recentes de cada (user_id, title) e
--      apaga o excedente em qualquer idade. É o que impede enxurrada — o caso
--      medido foram 1.490 linhas da MESMA chave em uma hora;
--   2. idade: apaga alerta com mais de 90 dias mesmo dentro do teto, alinhado
--      com a política que já vale para notificação lida.
--
-- A linha mais recente de cada assunto nunca é apagada, então o admin não perde
-- o sinal — só o volume.

CREATE OR REPLACE FUNCTION public.cleanup_workspace_notification_alerts(
  p_manter_por_assunto integer DEFAULT 5,
  p_dias integer DEFAULT 90
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $fn$
DECLARE
  v_apagadas integer;
BEGIN
  IF p_manter_por_assunto < 1 THEN
    RAISE EXCEPTION 'p_manter_por_assunto tem de ser >= 1: a mais recente de cada assunto nunca e apagada'
      USING ERRCODE = '22023';
  END IF;
  IF p_dias < 1 THEN
    RAISE EXCEPTION 'p_dias tem de ser >= 1' USING ERRCODE = '22023';
  END IF;

  WITH ranked AS (
    SELECT
      w.id,
      w.created_at,
      row_number() OVER (PARTITION BY w.user_id, w.title ORDER BY w.created_at DESC) AS recencia
    FROM public.workspace_notifications w
    WHERE w.category IN ('integrations', 'access_denied', 'security')
  ),
  apagadas AS (
    DELETE FROM public.workspace_notifications w
    USING ranked r
    WHERE w.id = r.id
      AND r.recencia > 1
      AND (
        r.recencia > p_manter_por_assunto
        OR r.created_at < now() - make_interval(days => p_dias)
      )
    RETURNING w.id
  )
  SELECT count(*) INTO v_apagadas FROM apagadas;

  RETURN v_apagadas;
END
$fn$;

REVOKE ALL ON FUNCTION public.cleanup_workspace_notification_alerts(integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cleanup_workspace_notification_alerts(integer, integer) TO service_role;

-- Roda uma vez por dia, fora da janela de pico. Nome estável para o job poder
-- ser reagendado sem duplicar.
SELECT cron.unschedule(jobid)
FROM cron.job
WHERE jobname = 'workspace-notification-alert-retention';

SELECT cron.schedule(
  'workspace-notification-alert-retention',
  '17 4 * * *',
  $cron$SELECT public.cleanup_workspace_notification_alerts();$cron$
);

DO $assercao$
DECLARE
  v_corpo text;
  v_job_ativo boolean;
BEGIN
  SELECT pg_get_functiondef(p.oid) INTO v_corpo
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'cleanup_workspace_notification_alerts';

  IF v_corpo IS NULL THEN
    RAISE EXCEPTION 'cleanup_workspace_notification_alerts() nao existe depois do CREATE';
  END IF;

  -- Negocio nunca pode entrar no filtro.
  IF position('''orders''' in v_corpo) > 0 OR position('''pedidos''' in v_corpo) > 0 THEN
    RAISE EXCEPTION 'a retencao alcancaria categoria de negocio: orders/pedidos no filtro';
  END IF;

  IF position('''integrations''' in v_corpo) = 0
     OR position('''access_denied''' in v_corpo) = 0
     OR position('''security''' in v_corpo) = 0 THEN
    RAISE EXCEPTION 'o filtro de categoria tecnica nao ficou completo';
  END IF;

  -- A mais recente de cada assunto tem de estar protegida.
  IF position('r.recencia > 1' in v_corpo) = 0 THEN
    RAISE EXCEPTION 'a protecao da linha mais recente de cada assunto saiu da funcao';
  END IF;

  IF position('search_path TO ''pg_catalog'', ''public''' in v_corpo) = 0 THEN
    RAISE EXCEPTION 'SECURITY DEFINER sem search_path fixo: regressao de hardening';
  END IF;

  SELECT active INTO v_job_ativo
  FROM cron.job
  WHERE jobname = 'workspace-notification-alert-retention';

  IF v_job_ativo IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'o job de retencao nao ficou agendado e ativo';
  END IF;
END
$assercao$;
