-- volta de 20261224150000_sic090_capacidade_fisica_no_orcamento.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='quotes' AND column_name='kit_caixa_volume_cm3') THEN ALTER TABLE public.quotes DROP COLUMN kit_caixa_volume_cm3 CASCADE; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='quotes' AND column_name='kit_ocupacao_percent') THEN ALTER TABLE public.quotes DROP COLUMN kit_ocupacao_percent CASCADE; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='quotes' AND column_name='kit_peso_total_g') THEN ALTER TABLE public.quotes DROP COLUMN kit_peso_total_g CASCADE; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='quotes' AND column_name='kit_conferencia_fisica') THEN ALTER TABLE public.quotes DROP COLUMN kit_conferencia_fisica CASCADE; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='quotes' AND column_name='kit_conferencia_motivo') THEN ALTER TABLE public.quotes DROP COLUMN kit_conferencia_motivo CASCADE; END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.quotes_kit_revisao_tecnica_idx') IS NOT NULL THEN DROP INDEX public.quotes_kit_revisao_tecnica_idx; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.sicoob_conferir_caixa_do_kit(jsonb,jsonb)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sicoob_conferir_caixa_do_kit(jsonb,jsonb) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.sicoob_registrar_conferencia_fisica_do_kit(uuid,jsonb,jsonb)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sicoob_registrar_conferencia_fisica_do_kit(uuid,jsonb,jsonb) RESTRICT'; END IF; END $volta$;

COMMIT;
