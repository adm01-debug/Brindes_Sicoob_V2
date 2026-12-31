-- volta de 20261228120000_pla_t046_catalogo_eventos_e_outbox.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='notification_event_catalog' AND policyname='notification_event_catalog_leitura') THEN EXECUTE 'DROP POLICY "' || replace('notification_event_catalog_leitura','"','""') || '" ON public.notification_event_catalog'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.notify_internal_event(text,text,text,text,int,text[],text,text,text,uuid,text[])') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.notify_internal_event(text,text,text,text,int,text[],text,text,text,uuid,text[]) RESTRICT'; END IF; END $volta$;
DROP TABLE IF EXISTS public.notification_event_catalog CASCADE;

COMMIT;
