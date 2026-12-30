-- volta de 20261224150000_sic090_capacidade_fisica_no_orcamento.sql

\set ON_ERROR_STOP on

BEGIN;

DROP INDEX IF EXISTS public.quotes_kit_revisao_tecnica_idx;
DROP FUNCTION IF EXISTS public.sicoob_conferir_caixa_do_kit(jsonb,jsonb) CASCADE;
DROP FUNCTION IF EXISTS public.sicoob_registrar_conferencia_fisica_do_kit(uuid,jsonb,jsonb) CASCADE;

COMMIT;
