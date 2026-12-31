-- Desfazer de 20261231235990_sic114_avisos_internos.sql (SIC-114).
\set ON_ERROR_STOP on
BEGIN;
DROP FUNCTION IF EXISTS public.notify_internal_event(text,text,text,text,integer,text[],text,text,text,uuid);
COMMIT;