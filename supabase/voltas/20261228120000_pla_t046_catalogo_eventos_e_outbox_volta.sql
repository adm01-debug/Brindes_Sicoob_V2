-- volta de 20261228120000_pla_t046_catalogo_eventos_e_outbox.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "notification_event_catalog_leitura" ON public.notification_event_catalog;
DROP FUNCTION IF EXISTS public.notify_internal_event(text,text,text,text,int,text[],text,text,text,uuid,text[]) CASCADE;
DROP TABLE IF EXISTS public.notification_event_catalog CASCADE;

COMMIT;
