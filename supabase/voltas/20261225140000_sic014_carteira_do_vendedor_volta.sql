-- volta de 20261225140000_sic014_carteira_do_vendedor.sql

\set ON_ERROR_STOP on

BEGIN;
DROP TABLE IF EXISTS public.sicoob_carteira_vendedor CASCADE;

-- policies, gatilhos e indices saem junto com a tabela, no DROP TABLE do fim

-- devolve o corpo anterior da funcao substituida por CREATE OR REPLACE
CREATE OR REPLACE FUNCTION public.sicoob_actor_can_manage_fulfillment(
  p_actor_id uuid,
  p_order_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.sicoob_orders o
    LEFT JOIN public.profiles p ON p.user_id = p_actor_id OR p.id = p_actor_id
    WHERE o.id = p_order_id
      AND (
        o.created_by = p_actor_id
        OR public.sic014_actor_is_carteira_of(p_actor_id, o.pa_id)
        OR EXISTS (
          SELECT 1 FROM public.user_roles ur
          WHERE ur.user_id = p_actor_id
            AND ur.role::text IN ('dev', 'supervisor')
        )
        OR (
          EXISTS (
            SELECT 1 FROM public.user_roles ur
            WHERE ur.user_id = p_actor_id
              AND ur.role::text IN ('gestor_compras', 'comprador_singular')
          )
          AND p.cooperativa_id = o.cooperative_id
        )
        OR (
          EXISTS (
            SELECT 1 FROM public.user_roles ur
            WHERE ur.user_id = p_actor_id AND ur.role::text = 'gerente_pa'
          )
          AND p.pa_id = o.pa_id
        )
      )
  );
$$;

DO $volta$ BEGIN IF to_regprocedure('public.sic014_pode_gerir_carteira(uuid)') IS NOT NULL THEN DROP FUNCTION public.sic014_pode_gerir_carteira(uuid) CASCADE; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.sic014_pode_gerir_carteira(uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sic014_pode_gerir_carteira(uuid) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.tg_sic014_carteira_updated_at()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.tg_sic014_carteira_updated_at() RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.tg_sic014_valida_vinculo()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.tg_sic014_valida_vinculo() RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.sic014_actor_is_carteira_of(uuid,uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sic014_actor_is_carteira_of(uuid,uuid) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.atribuir_pa_ao_vendedor(uuid,uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.atribuir_pa_ao_vendedor(uuid,uuid) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.remover_pa_do_vendedor(uuid,uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.remover_pa_do_vendedor(uuid,uuid) RESTRICT'; END IF; END $volta$;

-- devolve o corpo anterior que a migration substituiu
CREATE OR REPLACE FUNCTION public.sicoob_actor_can_manage_fulfillment(p_actor_id uuid, p_order_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  SELECT p_actor_id IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.sicoob_orders order_row
    WHERE order_row.id = p_order_id
      AND (
        order_row.created_by = p_actor_id
        OR EXISTS (
          SELECT 1 FROM public.user_roles actor_role
          WHERE actor_role.user_id = p_actor_id
            AND actor_role.role::text IN ('admin', 'manager', 'dev', 'supervisor')
        )
        OR (
          EXISTS (
            SELECT 1 FROM public.user_roles actor_role
            WHERE actor_role.user_id = p_actor_id
              AND actor_role.role::text IN ('gestor_compras', 'comprador_singular')
          )
          AND EXISTS (
            SELECT 1 FROM public.profiles actor_profile
            WHERE (actor_profile.user_id = p_actor_id OR actor_profile.id = p_actor_id)
              AND actor_profile.is_active IS TRUE
              AND actor_profile.deleted_at IS NULL
              AND actor_profile.cooperativa_id = order_row.cooperative_id
          )
        )
        OR (
          EXISTS (
            SELECT 1 FROM public.user_roles actor_role
            WHERE actor_role.user_id = p_actor_id
              AND actor_role.role::text IN ('gerente_pa', 'comprador_pac')
          )
          AND EXISTS (
            SELECT 1 FROM public.profiles actor_profile
            WHERE (actor_profile.user_id = p_actor_id OR actor_profile.id = p_actor_id)
              AND actor_profile.is_active IS TRUE
              AND actor_profile.deleted_at IS NULL
              AND actor_profile.pa_id = order_row.pa_id
          )
        )
      )
  );
$function$;

COMMIT;
