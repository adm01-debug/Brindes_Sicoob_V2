-- volta de 20261224170000_plb12_analise_tecnica_de_produto_sem_ficha.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ BEGIN IF to_regprocedure('public.support_request_technical_analysis(text,text,text[],text)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.support_request_technical_analysis(text,text,text[],text) RESTRICT'; END IF; END $volta$;

COMMIT;
