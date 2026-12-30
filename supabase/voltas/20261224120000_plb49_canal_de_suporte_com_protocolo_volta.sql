-- volta de 20261224120000_plb49_canal_de_suporte_com_protocolo.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "support_tickets_le_proprios_ou_admin" ON public.support_tickets;
DROP POLICY IF EXISTS "support_ticket_events_le" ON public.support_ticket_events;
DROP TRIGGER IF EXISTS "support_tickets_before_write" ON public.support_tickets;
DROP INDEX IF EXISTS public.support_tickets_autor_idx CASCADE;
DROP INDEX IF EXISTS public.support_tickets_abertos_idx CASCADE;
DROP INDEX IF EXISTS public.support_ticket_events_ticket_idx CASCADE;
DO $volta$ BEGIN IF to_regprocedure('public.support_ticket_before_write()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.support_ticket_before_write() RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.support_open_ticket(text,text,text,text,text,text)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.support_open_ticket(text,text,text,text,text,text) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.support_reply_ticket(uuid,text)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.support_reply_ticket(uuid,text) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.support_update_ticket(uuid,text,text,text,boolean)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.support_update_ticket(uuid,text,text,text,boolean) RESTRICT'; END IF; END $volta$;
DROP TABLE IF EXISTS public.support_tickets CASCADE;
DROP TABLE IF EXISTS public.support_ticket_events CASCADE;

COMMIT;
