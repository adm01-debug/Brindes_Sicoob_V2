-- volta de 20261221180000_sic114_notificacoes_arte_documento_remessa_avaria.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='notify_internal_event' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'notify_internal_event', a); END LOOP; END $volta$;
DROP FUNCTION IF EXISTS public.notify_internal_event(text,text,text,text,int,text[],text,text,text,uuid,text[]) CASCADE;

COMMIT;
