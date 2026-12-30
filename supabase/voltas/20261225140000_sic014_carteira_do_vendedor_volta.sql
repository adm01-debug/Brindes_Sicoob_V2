-- volta de 20261225140000_sic014_carteira_do_vendedor.sql
\set ON_ERROR_STOP on
BEGIN;
-- 1) derruba a cadeia da carteira antes de usar: a funcao substituida chama
--    sic014_actor_is_carteira_of, que sai aqui
DO $volta$ BEGIN IF to_regprocedure('public.sic014_pode_gerir_carteira(uuid)') IS NOT NULL THEN DROP FUNCTION public.sic014_pode_gerir_carteira(uuid) CASCADE; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.tg_sic014_carteira_updated_at()') IS NOT NULL THEN DROP FUNCTION public.tg_sic014_carteira_updated_at() CASCADE; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.tg_sic014_valida_vinculo()') IS NOT NULL THEN DROP FUNCTION public.tg_sic014_valida_vinculo() CASCADE; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.sic014_actor_is_carteira_of(uuid,uuid)') IS NOT NULL THEN DROP FUNCTION public.sic014_actor_is_carteira_of(uuid,uuid) CASCADE; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.atribuir_pa_ao_vendedor(uuid,uuid)') IS NOT NULL THEN DROP FUNCTION public.atribuir_pa_ao_vendedor(uuid,uuid) CASCADE; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.remover_pa_do_vendedor(uuid,uuid)') IS NOT NULL THEN DROP FUNCTION public.remover_pa_do_vendedor(uuid,uuid) CASCADE; END IF; END $volta$;
-- 2) devolve o corpo e a ACL originais da funcao substituida
CREATE OR REPLACE FUNCTION public.sicoob_actor_can_manage_fulfillment(
  p_actor_id uuid,
  p_order_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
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
REVOKE ALL ON FUNCTION public.sicoob_actor_can_manage_fulfillment(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sicoob_actor_can_manage_fulfillment(uuid, uuid) TO service_role;
-- 3) a tabela nova sai por ultimo, com tudo que aponta para ela
DROP TABLE IF EXISTS public.sicoob_carteira_vendedor CASCADE;
COMMIT;
