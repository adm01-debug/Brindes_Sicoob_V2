-- EDG-43: o monitor de erros alertava mas nao deixava rastro.
--
-- `error-monitor` roda a cada 5 minutos desde QA-62, conta os eventos
-- `severity = error` de `telemetry_query_performance` e, passando de 10, avisa
-- os admins por `workspace_notifications`. O que ele NAO fazia era guardar o
-- que viu: a unica saida era um log estruturado no stdout da edge, que expira
-- no plano free e nao responde "o monitor estava rodando ontem as 3h?".
--
-- Efeito pratico do buraco: quando a telemetria parou em 04/12/2026, o monitor
-- continuou "rodando" e respondendo `ok` com zero erros, porque zero era o
-- valor correto de uma tabela que nao recebia nada mais. Ninguem tinha como
-- ver que o monitor estava vivo, mas cego.
--
-- Esta migration so cria o historico. A edge passa a gravar uma linha por
-- verificacao (ver `supabase/functions/error-monitor/index.ts`), do mesmo jeito
-- que `qa_block_monitor_runs` faz para o vigia de bloqueios de QA.
--
-- Nao altera nenhuma das 101 funcoes: nenhuma edge nova, nenhum job novo.

CREATE TABLE IF NOT EXISTS public.error_monitor_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ran_at timestamptz NOT NULL DEFAULT now(),
  trigger text NOT NULL CHECK (trigger IN ('cron', 'manual')),
  triggered_by uuid,
  window_minutes integer NOT NULL DEFAULT 5 CHECK (window_minutes > 0),
  error_count integer NOT NULL DEFAULT 0 CHECK (error_count >= 0),
  threshold integer NOT NULL DEFAULT 10 CHECK (threshold > 0),
  alerted boolean NOT NULL DEFAULT false,
  notified_count integer NOT NULL DEFAULT 0 CHECK (notified_count >= 0),
  error_message text
);

CREATE INDEX IF NOT EXISTS idx_error_monitor_runs_ran_at
  ON public.error_monitor_runs (ran_at DESC);

ALTER TABLE public.error_monitor_runs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.error_monitor_runs FROM PUBLIC;
REVOKE ALL ON TABLE public.error_monitor_runs FROM anon;
REVOKE ALL ON TABLE public.error_monitor_runs FROM authenticated;
GRANT SELECT ON TABLE public.error_monitor_runs TO authenticated;
GRANT ALL ON TABLE public.error_monitor_runs TO service_role;

DROP POLICY IF EXISTS "error_monitor_runs_select_telemetry" ON public.error_monitor_runs;
CREATE POLICY "error_monitor_runs_select_telemetry"
  ON public.error_monitor_runs FOR SELECT TO authenticated
  USING (public.can_view_telemetry(auth.uid()));

COMMENT ON TABLE public.error_monitor_runs IS
'EDG-43: uma linha por verificacao do error-monitor (cron a cada 5 min ou clique manual). error_message preenchido quando a propria verificacao falhou — e assim que se distingue "sem erro" de "monitor cego". Escrita so por service_role; leitura por can_view_telemetry().';

DO $assert$
BEGIN
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.error_monitor_runs'::regclass) THEN
    RAISE EXCEPTION 'RLS desligada em error_monitor_runs';
  END IF;
  IF has_table_privilege('anon', 'public.error_monitor_runs', 'SELECT') THEN
    RAISE EXCEPTION 'error_monitor_runs legivel por anon';
  END IF;
  IF has_table_privilege('authenticated', 'public.error_monitor_runs', 'INSERT, UPDATE, DELETE') THEN
    RAISE EXCEPTION 'error_monitor_runs gravavel por authenticated';
  END IF;
  IF NOT has_table_privilege('service_role', 'public.error_monitor_runs', 'INSERT') THEN
    RAISE EXCEPTION 'error_monitor_runs sem INSERT para service_role';
  END IF;
END $assert$;
