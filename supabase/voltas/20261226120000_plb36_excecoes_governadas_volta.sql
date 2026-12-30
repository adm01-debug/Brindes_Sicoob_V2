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
DROP FUNCTION IF EXISTS public.tg_sicoob_policy_exceptions_touch() CASCADE;
DROP FUNCTION IF EXISTS public.tg_sicoob_policy_exceptions_segregacao() CASCADE;
DROP FUNCTION IF EXISTS public.plb36_pode_ver_excecao(public.sicoob_policy_exceptions,uuid) CASCADE;
DROP FUNCTION IF EXISTS public.plb36_pode_decidir_excecao(uuid) CASCADE;
DROP FUNCTION IF EXISTS public.plb36_excecao_vigente(text,uuid,uuid,uuid,uuid) CASCADE;
DROP FUNCTION IF EXISTS public.plb36_recalcular_solicitacoes(uuid,uuid,uuid) CASCADE;
DROP FUNCTION IF EXISTS public.tg_plb36_recalcular_aprovacoes() CASCADE;
DROP FUNCTION IF EXISTS public.plb36_expirar_excecoes() CASCADE;
DROP FUNCTION IF EXISTS public.plb36_regra_afeta_excecao(text) CASCADE;
DROP FUNCTION IF EXISTS public.plb36_solicitar_excecao(text,text,uuid,uuid,uuid,text,timestamptz,timestamptz,integer) CASCADE;
DROP FUNCTION IF EXISTS public.plb36_decidir_excecao(uuid,boolean,text) CASCADE;
DROP FUNCTION IF EXISTS public.plb36_revogar_excecao(uuid,text) CASCADE;
DROP FUNCTION IF EXISTS public.plb36_registrar_uso(uuid) CASCADE;
DROP FUNCTION IF EXISTS public.plb36_fornecedor_unico_autorizado(uuid) CASCADE;
DROP TABLE IF EXISTS public.sicoob_policy_exceptions CASCADE;

COMMIT;
