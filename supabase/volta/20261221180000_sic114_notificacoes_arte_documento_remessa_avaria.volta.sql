-- Desfaz 20261221180000 (avisos de arte, documento e remessa por avaria).
\set ON_ERROR_STOP on
BEGIN;
DROP FUNCTION IF EXISTS public.notify_internal_event(text,text,text,text,integer,text[],text,text,text,uuid,text[]);
COMMIT;
