-- volta de 20261224170000_plb12_analise_tecnica_de_produto_sem_ficha.sql

\set ON_ERROR_STOP on

BEGIN;

DROP FUNCTION IF EXISTS public.support_request_technical_analysis(text,text,text[],text) CASCADE;

COMMIT;
