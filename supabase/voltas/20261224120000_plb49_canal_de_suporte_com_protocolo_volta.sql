-- volta de 20261224120000_plb49_canal_de_suporte_com_protocolo.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='support_tickets' AND policyname='support_tickets_le_proprios_ou_admin') THEN EXECUTE 'DROP POLICY "' || replace('support_tickets_le_proprios_ou_admin','"','""') || '" ON public.support_tickets'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='support_ticket_events' AND policyname='support_ticket_events_le') THEN EXECUTE 'DROP POLICY "' || replace('support_ticket_events_le','"','""') || '" ON public.support_ticket_events'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname='support_tickets' AND t.tgname='support_tickets_before_write') THEN EXECUTE 'DROP TRIGGER "' || replace('support_tickets_before_write','"','""') || '"' || ' ON public.support_tickets';END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.support_tickets_autor_idx') IS NOT NULL THEN DROP INDEX public.support_tickets_autor_idx; END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.support_tickets_abertos_idx') IS NOT NULL THEN DROP INDEX public.support_tickets_abertos_idx; END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.support_ticket_events_ticket_idx') IS NOT NULL THEN DROP INDEX public.support_ticket_events_ticket_idx; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.support_ticket_before_write()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.support_ticket_before_write() RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.support_open_ticket(text,text,text,text,text,text)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.support_open_ticket(text,text,text,text,text,text) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.support_reply_ticket(uuid,text)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.support_reply_ticket(uuid,text) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.support_update_ticket(uuid,text,text,text,boolean)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.support_update_ticket(uuid,text,text,text,boolean) RESTRICT'; END IF; END $volta$;
DROP TABLE IF EXISTS public.support_tickets CASCADE;
DROP TABLE IF EXISTS public.support_ticket_events CASCADE;

COMMIT;
