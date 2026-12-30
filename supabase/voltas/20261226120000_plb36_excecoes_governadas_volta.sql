-- volta de 20261226120000_plb36_excecoes_governadas.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='sicoob_policy_exceptions' AND policyname='excecoes visiveis para quem e afetado') THEN EXECUTE 'DROP POLICY "' || replace('excecoes visiveis para quem e afetado','"','""') || '" ON public.sicoob_policy_exceptions'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='sicoob_policy_exceptions' AND policyname='excecao solicitada em nome proprio') THEN EXECUTE 'DROP POLICY "' || replace('excecao solicitada em nome proprio','"','""') || '" ON public.sicoob_policy_exceptions'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='sicoob_policy_exceptions' AND policyname='decisao e revogacao por quem tem autoridade') THEN EXECUTE 'DROP POLICY "' || replace('decisao e revogacao por quem tem autoridade','"','""') || '" ON public.sicoob_policy_exceptions'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname='sicoob_policy_exceptions' AND t.tgname='trg_sicoob_policy_exceptions_touch') THEN EXECUTE 'DROP TRIGGER "' || replace('trg_sicoob_policy_exceptions_touch','"','""') || '"' || ' ON public.sicoob_policy_exceptions';END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname='sicoob_policy_exceptions' AND t.tgname='trg_sicoob_policy_exceptions_segregacao') THEN EXECUTE 'DROP TRIGGER "' || replace('trg_sicoob_policy_exceptions_segregacao','"','""') || '"' || ' ON public.sicoob_policy_exceptions';END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname='sicoob_policy_exceptions' AND t.tgname='trg_plb36_recalcular_aprovacoes') THEN EXECUTE 'DROP TRIGGER "' || replace('trg_plb36_recalcular_aprovacoes','"','""') || '"' || ' ON public.sicoob_policy_exceptions';END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.idx_sicoob_policy_exceptions_lookup') IS NOT NULL THEN DROP INDEX public.idx_sicoob_policy_exceptions_lookup; END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.idx_sicoob_policy_exceptions_escopo') IS NOT NULL THEN DROP INDEX public.idx_sicoob_policy_exceptions_escopo; END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.uq_sicoob_policy_exceptions_viva') IS NOT NULL THEN DROP INDEX public.uq_sicoob_policy_exceptions_viva; END IF; END $volta$;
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
