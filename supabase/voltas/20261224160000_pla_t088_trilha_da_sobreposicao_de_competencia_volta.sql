-- volta de 20261224160000_pla_t088_trilha_da_sobreposicao_de_competencia.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ BEGIN IF to_regprocedure('public.pa_budget_close_competence(uuid,int,int,boolean,boolean,text)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.pa_budget_close_competence(uuid,int,int,boolean,boolean,text) RESTRICT'; END IF; END $volta$;

COMMIT;
