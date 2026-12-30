-- volta de 20261224140000_sic141_parametros_operacionais_por_cooperativa.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "sicoob_parametros_select" ON public.sicoob_parametros_cooperativa;
DROP INDEX IF EXISTS public.sicoob_parametros_uma_vigente CASCADE;
DROP INDEX IF EXISTS public.sicoob_parametros_historico_idx CASCADE;
DROP FUNCTION IF EXISTS public.sicoob_parametros_vigentes(uuid) CASCADE;
DROP FUNCTION IF EXISTS public.sicoob_definir_parametros_cooperativa(uuid,integer,integer,numeric,integer,text) CASCADE;
DROP TABLE IF EXISTS public.sicoob_parametros_cooperativa CASCADE;

COMMIT;
