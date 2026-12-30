-- volta de 20261228180000_db10_numeracao_anual_sem_corrida.sql

\set ON_ERROR_STOP on

BEGIN;

DROP INDEX IF EXISTS public.uq_quotes_quote_number_nao_vazio CASCADE;
DO $volta$ BEGIN IF to_regprocedure('public.generate_quote_number()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.generate_quote_number() RESTRICT'; END IF; END $volta$;

COMMIT;
