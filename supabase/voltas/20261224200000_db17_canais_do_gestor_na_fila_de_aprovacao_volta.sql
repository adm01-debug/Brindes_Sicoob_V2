-- volta de 20261224200000_db17_canais_do_gestor_na_fila_de_aprovacao.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ BEGIN IF to_regprocedure('public.sicoob_approval_channels_for_order(uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sicoob_approval_channels_for_order(uuid) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.enqueue_sicoob_approval_event(uuid,text)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.enqueue_sicoob_approval_event(uuid,text) RESTRICT'; END IF; END $volta$;

COMMIT;
