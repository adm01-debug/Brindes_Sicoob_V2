-- Fecha o contrato de initplan da migration 20261209110000 (APLICAR 48241703187, 09/12/2026).
--
-- A guarda de contrato do runner (cláusula c44, "rls_auth_initplan_candidate_count = 0")
-- cancelou o lote porque a policy qa_block_monitor_runs_select_telemetry chamava
-- can_view_telemetry(auth.uid()) sem o invólucro (SELECT auth.uid()): o Postgres
-- reavaliaria auth.uid() por linha em vez de uma vez por consulta.
--
-- Migration mesclada é imutável (a 20261209110000 nunca foi aplicada, mas já está na main
-- com sha256 registrado); esta migration roda logo depois dela no mesmo lote e troca só o
-- USING dessa policy. A semântica não muda: (SELECT auth.uid()) devolve o mesmo valor.
ALTER POLICY "qa_block_monitor_runs_select_telemetry" ON public.qa_block_monitor_runs
  USING (public.can_view_telemetry((SELECT auth.uid())));

DO $initplan_check$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'qa_block_monitor_runs'
      AND (
        COALESCE(qual, '') ~ 'auth\.(uid|role|jwt)\(\)'
        OR COALESCE(with_check, '') ~ 'auth\.(uid|role|jwt)\(\)'
      )
      AND CONCAT_WS(' ', qual, with_check) !~* 'select\s+auth\.(uid|role|jwt)\(\)'
  ) THEN
    RAISE EXCEPTION 'qa_block_monitor_runs ainda tem policy com auth.uid() sem SELECT; lote cancelado.';
  END IF;
END
$initplan_check$;
