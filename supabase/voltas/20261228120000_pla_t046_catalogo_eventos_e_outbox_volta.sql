-- volta de 20261228120000_pla_t046_catalogo_eventos_e_outbox.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "notification_event_catalog_leitura" ON public.notification_event_catalog;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='notify_internal_event' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'notify_internal_event', a); END LOOP; END $volta$;
DROP FUNCTION IF EXISTS public.notify_internal_event(text,text,text,text,int,text[],text,text,text,uuid,text[]) CASCADE;
DROP TABLE IF EXISTS public.notification_event_catalog CASCADE;

COMMIT;
