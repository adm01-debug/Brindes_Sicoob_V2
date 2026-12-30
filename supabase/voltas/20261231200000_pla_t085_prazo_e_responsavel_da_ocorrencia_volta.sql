-- volta de 20261231200000_pla_t085_prazo_e_responsavel_da_ocorrencia.sql

\set ON_ERROR_STOP on

BEGIN;

DROP TRIGGER IF EXISTS "sicoob_order_incidents_prazo_before_write" ON public.sicoob_order_incidents;
DROP INDEX IF EXISTS public.sicoob_order_incidents_responsavel_idx;
DROP INDEX IF EXISTS public.sicoob_order_incidents_prazo_idx;
DROP FUNCTION IF EXISTS public.sicoob_order_incident_prazo_before_write() CASCADE;
DROP FUNCTION IF EXISTS public.sicoob_assign_order_incident(uuid,uuid,timestamptz) CASCADE;
DROP FUNCTION IF EXISTS public.sicoob_order_incidents_em_atraso(integer) CASCADE;

COMMIT;
