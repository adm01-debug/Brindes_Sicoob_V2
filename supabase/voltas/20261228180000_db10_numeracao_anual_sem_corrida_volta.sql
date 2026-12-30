-- volta de 20261228180000_db10_numeracao_anual_sem_corrida.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ BEGIN IF to_regclass('public.uq_quotes_quote_number_nao_vazio') IS NOT NULL THEN DROP INDEX public.uq_quotes_quote_number_nao_vazio; END IF; END $volta$;

COMMIT;
