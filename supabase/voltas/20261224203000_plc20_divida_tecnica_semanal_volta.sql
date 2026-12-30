-- volta de 20261224203000_plc20_divida_tecnica_semanal.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "divida tecnica visivel para admin e gerente" ON public.sicoob_technical_debt_snapshots;
DROP POLICY IF EXISTS "somente admin registra foto de divida" ON public.sicoob_technical_debt_snapshots;
DROP POLICY IF EXISTS "somente admin corrige foto de divida" ON public.sicoob_technical_debt_snapshots;
DROP INDEX IF EXISTS public.idx_sicoob_technical_debt_semana CASCADE;
DROP TABLE IF EXISTS public.sicoob_technical_debt_snapshots CASCADE;

COMMIT;
