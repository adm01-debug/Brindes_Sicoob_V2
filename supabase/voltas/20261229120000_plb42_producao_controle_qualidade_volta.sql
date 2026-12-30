-- volta de 20261229120000_plb42_producao_controle_qualidade.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "sicoob_production_batches_read" ON public.sicoob_production_batches;
DROP TRIGGER IF EXISTS "trg_sicoob_production_batches_updated_at" ON public.sicoob_production_batches;
DROP INDEX IF EXISTS public.idx_sicoob_production_batches_order CASCADE;
DROP INDEX IF EXISTS public.ux_sicoob_production_batches_aberto CASCADE;
DROP FUNCTION IF EXISTS public.plb42_arte_aprovada_vigente(uuid,uuid) CASCADE;
DROP FUNCTION IF EXISTS public.open_sicoob_production_batch(uuid,uuid,text,text,text,integer) CASCADE;
DROP FUNCTION IF EXISTS public.confirm_sicoob_production_batch_material(uuid,text,text) CASCADE;
DROP FUNCTION IF EXISTS public.record_sicoob_production_batch(uuid,integer,integer) CASCADE;
DROP FUNCTION IF EXISTS public.inspect_sicoob_production_batch(uuid,boolean,text) CASCADE;
DROP FUNCTION IF EXISTS public.cancel_sicoob_production_batch(uuid,text) CASCADE;
DROP FUNCTION IF EXISTS public.list_sicoob_production_batches(uuid) CASCADE;
DROP TABLE IF EXISTS public.sicoob_production_batches CASCADE;

COMMIT;
