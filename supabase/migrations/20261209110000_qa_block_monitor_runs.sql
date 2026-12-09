-- QA-62 / PLC-35: historico do vigia de bloqueios de QA (`qa-block-monitor`).
--
-- Medido em 09/12/2026 em producao (cfmzkthhgliqelozlmwu, somente leitura):
--   * `query_telemetry` tem 64.995 linhas e a ultima e de 04/12/2026 20:47 UTC:
--     a telemetria esta parada ha ~5 dias e nada avisou;
--   * as severidades realmente gravadas sao `ok`, `slow`, `very_slow` e `error`
--     (nunca `critical`), por isso o corpo original da edge, que filtrava
--     `severity = 'critical'`, nunca disparava o check de erros;
--   * `is_rls_violation` existe em `query_telemetry` (0 casos).
--
-- Cada verificacao da edge passa a ser gravada aqui, tanto a do botao
-- "Verificar agora" de /admin/telemetria quanto a do cron (quando o dono
-- agendar). Quem le: `can_view_telemetry()` (helper semantico, docs/RBAC_HELPERS.md).
-- Quem escreve: so a edge, com service_role. Sem policy de escrita de proposito.
--
-- Esta migration NAO agenda cron: publicar a edge e agenda-la e decisao do dono.

CREATE TABLE IF NOT EXISTS public.qa_block_monitor_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ran_at timestamptz NOT NULL DEFAULT now(),
  trigger text NOT NULL CHECK (trigger IN ('cron', 'manual')),
  triggered_by uuid,
  blocks jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(blocks) = 'array'),
  blocks_count integer NOT NULL DEFAULT 0 CHECK (blocks_count >= 0)
);

CREATE INDEX IF NOT EXISTS idx_qa_block_monitor_runs_ran_at
  ON public.qa_block_monitor_runs (ran_at DESC);

ALTER TABLE public.qa_block_monitor_runs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.qa_block_monitor_runs FROM PUBLIC;
REVOKE ALL ON TABLE public.qa_block_monitor_runs FROM anon;
REVOKE ALL ON TABLE public.qa_block_monitor_runs FROM authenticated;
GRANT SELECT ON TABLE public.qa_block_monitor_runs TO authenticated;
GRANT ALL ON TABLE public.qa_block_monitor_runs TO service_role;

DROP POLICY IF EXISTS "qa_block_monitor_runs_select_telemetry" ON public.qa_block_monitor_runs;
CREATE POLICY "qa_block_monitor_runs_select_telemetry"
  ON public.qa_block_monitor_runs FOR SELECT TO authenticated
  USING (public.can_view_telemetry(auth.uid()));

COMMENT ON TABLE public.qa_block_monitor_runs IS
'QA-62/PLC-35: uma linha por verificacao do qa-block-monitor (cron ou botao Verificar agora). blocks = [{type, count?, message}] com type ERROR_SPIKE, RLS_VIOLATION ou TELEMETRY_OFFLINE. Escrita so por service_role; leitura por can_view_telemetry().';

DO $assert$
BEGIN
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.qa_block_monitor_runs'::regclass) THEN
    RAISE EXCEPTION 'RLS desligada em qa_block_monitor_runs';
  END IF;
  IF has_table_privilege('anon', 'public.qa_block_monitor_runs', 'SELECT') THEN
    RAISE EXCEPTION 'qa_block_monitor_runs legivel por anon';
  END IF;
  IF has_table_privilege('authenticated', 'public.qa_block_monitor_runs', 'INSERT, UPDATE, DELETE') THEN
    RAISE EXCEPTION 'qa_block_monitor_runs gravavel por authenticated';
  END IF;
  IF NOT has_table_privilege('service_role', 'public.qa_block_monitor_runs', 'INSERT') THEN
    RAISE EXCEPTION 'qa_block_monitor_runs sem INSERT para service_role';
  END IF;
END $assert$;

-- =====================================================
-- Down (reversao)
-- =====================================================
--   DROP TABLE public.qa_block_monitor_runs;  -- backup antes: _backup_qa_block_monitor_runs_YYYYMMDD
