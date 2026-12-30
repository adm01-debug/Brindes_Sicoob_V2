-- volta de 20261224200000_db17_canais_do_gestor_na_fila_de_aprovacao.sql

\set ON_ERROR_STOP on

BEGIN;

DROP FUNCTION IF EXISTS public.sicoob_approval_channels_for_order(uuid) CASCADE;
DROP FUNCTION IF EXISTS public.enqueue_sicoob_approval_event(uuid,text) CASCADE;

COMMIT;
