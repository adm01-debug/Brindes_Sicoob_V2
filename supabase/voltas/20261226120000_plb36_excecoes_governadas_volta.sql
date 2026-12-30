-- volta de 20261226120000_plb36_excecoes_governadas.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "excecoes visiveis para quem e afetado" ON public.sicoob_policy_exceptions;
DROP POLICY IF EXISTS "excecao solicitada em nome proprio" ON public.sicoob_policy_exceptions;
DROP POLICY IF EXISTS "decisao e revogacao por quem tem autoridade" ON public.sicoob_policy_exceptions;
DROP TRIGGER IF EXISTS "trg_sicoob_policy_exceptions_touch" ON public.sicoob_policy_exceptions;
DROP TRIGGER IF EXISTS "trg_sicoob_policy_exceptions_segregacao" ON public.sicoob_policy_exceptions;
DROP TRIGGER IF EXISTS "trg_plb36_recalcular_aprovacoes" ON public.sicoob_policy_exceptions;
DROP INDEX IF EXISTS public.idx_sicoob_policy_exceptions_lookup CASCADE;
DROP INDEX IF EXISTS public.idx_sicoob_policy_exceptions_escopo CASCADE;
DROP INDEX IF EXISTS public.uq_sicoob_policy_exceptions_viva CASCADE;
DO $volta$ BEGIN IF to_regprocedure('public.tg_sicoob_policy_exceptions_touch()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.tg_sicoob_policy_exceptions_touch() RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.tg_sicoob_policy_exceptions_segregacao()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.tg_sicoob_policy_exceptions_segregacao() RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.plb36_pode_ver_excecao(public.sicoob_policy_exceptions,uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.plb36_pode_ver_excecao(public.sicoob_policy_exceptions,uuid) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.plb36_pode_decidir_excecao(uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.plb36_pode_decidir_excecao(uuid) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.plb36_excecao_vigente(text,uuid,uuid,uuid,uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.plb36_excecao_vigente(text,uuid,uuid,uuid,uuid) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.plb36_recalcular_solicitacoes(uuid,uuid,uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.plb36_recalcular_solicitacoes(uuid,uuid,uuid) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.tg_plb36_recalcular_aprovacoes()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.tg_plb36_recalcular_aprovacoes() RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.plb36_expirar_excecoes()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.plb36_expirar_excecoes() RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.plb36_regra_afeta_excecao(text)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.plb36_regra_afeta_excecao(text) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.plb36_solicitar_excecao(text,text,uuid,uuid,uuid,text,timestamptz,timestamptz,integer)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.plb36_solicitar_excecao(text,text,uuid,uuid,uuid,text,timestamptz,timestamptz,integer) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.plb36_decidir_excecao(uuid,boolean,text)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.plb36_decidir_excecao(uuid,boolean,text) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.plb36_revogar_excecao(uuid,text)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.plb36_revogar_excecao(uuid,text) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.plb36_registrar_uso(uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.plb36_registrar_uso(uuid) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.plb36_fornecedor_unico_autorizado(uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.plb36_fornecedor_unico_autorizado(uuid) RESTRICT'; END IF; END $volta$;
DROP TABLE IF EXISTS public.sicoob_policy_exceptions CASCADE;

COMMIT;
