-- DOC-34 (republicacao): mesmo DDL da 20261203020000_doc34_relatorio_mensal_persistencia_e_cron.sql,
-- com o typo `ENABLE ROWLEVEL SECURITY` corrigido para `ENABLE ROW LEVEL SECURITY`.
-- A original nunca foi aplicavel (erro 42601 no run 48198530459 de apply-sicoob-migrations.yml)
-- e migration mesclada e imutavel, entao o conteudo e republicado aqui.

-- DOC-34 (fatia 1): persistencia e agendamento do relatorio mensal de saude.
--
-- Medido em 03/12/2026 no codigo do repo:
--   * `monthly-health-report/index.ts` calculava o relatorio e devolvia no corpo
--     HTTP. `net.http_post` descarta o corpo, entao nenhum cron o entregava: o
--     gestor nao recebia o relatorio mensal prometido.
--   * reportava "SLA 100%" quando nao havia pedido nenhum no mes (mes sem
--     operacao aparecia como excelencia).
--   * nao gravava nada: sem historico, a tela de gestao nao tinha o que ler.
--
-- Esta migration cria a tabela de ciclo, o despachante e o job. O calculo, o
-- HTML do e-mail e o envio por Resend vivem na edge (`report-data.ts`), que
-- ganhou idempotencia por `period`: duas invocacoes no mesmo mes nao geram dois
-- e-mails (unique em `period`).
--
-- SMS fica de fora de proposito. Medido: nao existe `notification_channels`
-- com provider SMS ativo nem `RESEND_*`/Twilio configurado. Inventar um canal
-- que nao tem credencial daria um "alerta enviado" que nunca sai. O canal de
-- alerta critico real do produto e `dispatch-notification-queue` (app + e-mail
-- + WhatsApp por preferencia do usuario), e o e-mail do relatorio usa Resend,
-- que ja esta configurado para os relatorios agendados.

CREATE TABLE IF NOT EXISTS public.monthly_health_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period text NOT NULL,
  status text NOT NULL,
  metrics jsonb NOT NULL DEFAULT '{}'::jsonb,
  recipients text[] NOT NULL DEFAULT '{}'::text[],
  generated_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  provider_message_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT monthly_health_reports_period_format CHECK (period ~ '^[0-9]{4}-[0-9]{2}$'),
  CONSTRAINT monthly_health_reports_status_check CHECK (status IN ('Healthy', 'Degraded', 'Critical')),
  CONSTRAINT monthly_health_reports_period_unique UNIQUE (period)
);

COMMENT ON TABLE public.monthly_health_reports IS
'DOC-34: um ciclo por mes do relatorio de saude enviado a gestao. `period` unico garante um e-mail por mes; `sent_at` nulo = gravado e nao entregue.';

ALTER TABLE public.monthly_health_reports ENABLE ROW LEVEL SECURITY;

-- Somente leitura para quem administra a operacao. Escrita e so pela edge com
-- service_role, que ignora RLS.
DROP POLICY IF EXISTS monthly_health_reports_admin_read ON public.monthly_health_reports;
CREATE POLICY monthly_health_reports_admin_read
  ON public.monthly_health_reports
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

REVOKE ALL ON public.monthly_health_reports FROM anon;
REVOKE ALL ON public.monthly_health_reports FROM authenticated;
GRANT SELECT ON public.monthly_health_reports TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.monthly_health_reports TO service_role;

CREATE INDEX IF NOT EXISTS idx_monthly_health_reports_period_desc
  ON public.monthly_health_reports (period DESC);

-- =====================================================
-- Despachante (mesmo padrao de 20261202013000)
-- =====================================================
CREATE OR REPLACE FUNCTION public.dispatch_sicoob_monthly_health_report()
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
  FROM vault.decrypted_secrets WHERE name = 'sicoob_project_url'
  ORDER BY updated_at DESC LIMIT 1;

  SELECT decrypted_secret INTO v_internal_secret
  FROM vault.decrypted_secrets WHERE name = 'sicoob_internal_function_secret'
  ORDER BY updated_at DESC LIMIT 1;

  v_project_url := rtrim(COALESCE(v_project_url, ''), '/');
  IF v_project_url !~ '^https://[a-z0-9-]+[.]supabase[.]co$'
     OR length(COALESCE(v_internal_secret, '')) NOT BETWEEN 32 AND 512 THEN
    RAISE WARNING 'Relatorio mensal de saude nao configurado no Vault';
    RETURN NULL;
  END IF;

  SELECT net.http_post(
    url := v_project_url || '/functions/v1/monthly-health-report',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-sicoob-internal-secret', v_internal_secret
    ),
    body := jsonb_build_object('trigger', 'cron'),
    timeout_milliseconds := 30000
  ) INTO v_request_id;

  RETURN v_request_id;
END
$function$;

REVOKE ALL ON FUNCTION public.dispatch_sicoob_monthly_health_report() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.dispatch_sicoob_monthly_health_report() FROM anon;
REVOKE ALL ON FUNCTION public.dispatch_sicoob_monthly_health_report() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.dispatch_sicoob_monthly_health_report() TO service_role;

COMMENT ON FUNCTION public.dispatch_sicoob_monthly_health_report() IS
'DOC-34: dispara monthly-health-report, que calcula o mes, grava em monthly_health_reports e envia o e-mail a gestao. Le URL e segredo do Vault a cada execucao.';

DO $desagenda$
BEGIN
  PERFORM cron.unschedule(jobid)
  FROM cron.job
  WHERE jobname = 'sicoob-monthly-health-report';
END
$desagenda$;

-- 07:10 UTC do dia 1o = 04:10 em Brasilia, depois do follow-up (06:20) e da
-- auditoria de dono (06:50) para nao competirem por conexao.
SELECT cron.schedule(
  'sicoob-monthly-health-report',
  '10 7 1 * *',
  $cron$SELECT public.dispatch_sicoob_monthly_health_report();$cron$
);

DO $assert$
DECLARE
  v_jobs integer;
BEGIN
  SELECT count(*) INTO v_jobs
  FROM cron.job
  WHERE jobname = 'sicoob-monthly-health-report';

  IF v_jobs <> 1 THEN
    RAISE EXCEPTION 'O job sicoob-monthly-health-report nao foi agendado (encontrados %)', v_jobs;
  END IF;

  IF has_function_privilege('anon', 'public.dispatch_sicoob_monthly_health_report()', 'EXECUTE') THEN
    RAISE EXCEPTION 'dispatch_sicoob_monthly_health_report executavel por anon';
  END IF;
  IF NOT has_function_privilege('service_role', 'public.dispatch_sicoob_monthly_health_report()', 'EXECUTE') THEN
    RAISE EXCEPTION 'dispatch_sicoob_monthly_health_report perdeu EXECUTE do service_role';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace,
         aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
    WHERE n.nspname = 'public'
      AND p.proname = 'dispatch_sicoob_monthly_health_report'
      AND a.grantee = 0
      AND a.privilege_type = 'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'despachante do relatorio mensal executavel por PUBLIC';
  END IF;

  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.monthly_health_reports'::regclass) THEN
    RAISE EXCEPTION 'monthly_health_reports sem RLS';
  END IF;
END $assert$;

-- =====================================================
-- Down (reversao)
-- =====================================================
--   SELECT cron.unschedule('sicoob-monthly-health-report');
--   DROP FUNCTION public.dispatch_sicoob_monthly_health_report();
--   DROP TABLE public.monthly_health_reports;
