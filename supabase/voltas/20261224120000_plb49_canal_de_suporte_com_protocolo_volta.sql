-- volta de 20261224120000_plb49_canal_de_suporte_com_protocolo.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "support_tickets_le_proprios_ou_admin" ON public.support_tickets;
DROP POLICY IF EXISTS "support_ticket_events_le" ON public.support_ticket_events;
DROP TRIGGER IF EXISTS "support_tickets_before_write" ON public.support_tickets;
DROP INDEX IF EXISTS public.support_tickets_autor_idx CASCADE;
DROP INDEX IF EXISTS public.support_tickets_abertos_idx CASCADE;
DROP INDEX IF EXISTS public.support_ticket_events_ticket_idx CASCADE;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='support_open_ticket' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'support_open_ticket', a); END LOOP; END $volta$;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='support_reply_ticket' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'support_reply_ticket', a); END LOOP; END $volta$;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='support_update_ticket' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'support_update_ticket', a); END LOOP; END $volta$;
DROP FUNCTION IF EXISTS public.support_ticket_before_write() CASCADE;
DROP FUNCTION IF EXISTS public.support_open_ticket(text,text,text,text,text,text) CASCADE;
DROP FUNCTION IF EXISTS public.support_reply_ticket(uuid,text) CASCADE;
DROP FUNCTION IF EXISTS public.support_update_ticket(uuid,text,text,text,boolean) CASCADE;
DROP TABLE IF EXISTS public.support_tickets CASCADE;
DROP TABLE IF EXISTS public.support_ticket_events CASCADE;

COMMIT;
