-- volta de 20261221180000_sic114_notificacoes_arte_documento_remessa_avaria.sql

\set ON_ERROR_STOP on

BEGIN;

DROP FUNCTION IF EXISTS public.notify_internal_event(text,text,text,text,int,text[],text,text,text,uuid,text[]) CASCADE;

COMMIT;
