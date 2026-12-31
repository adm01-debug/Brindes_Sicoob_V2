-- Desfaz 20261224180000 (multiplos vinculos e contexto ativo).
-- current_user_* voltam a ler so profiles, o que era o comportamento de antes.
-- user_active_unit/user_unit_links tambem sao tocadas pela 20261231235950; aqui a
-- remocao e condicional, sempre conferindo antes que nao ha vinculo gravado.
\set ON_ERROR_STOP on
BEGIN;
CREATE OR REPLACE FUNCTION public.current_user_cooperativa_id()
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT profile.cooperativa_id
    FROM public.profiles AS profile
   WHERE (profile.user_id = (SELECT auth.uid()) OR profile.id = (SELECT auth.uid()))
     AND profile.is_active IS TRUE
     AND profile.deleted_at IS NULL
   LIMIT 1;
$$;
CREATE OR REPLACE FUNCTION public.current_user_pa_id()
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT profile.pa_id
    FROM public.profiles AS profile
   WHERE (profile.user_id = (SELECT auth.uid()) OR profile.id = (SELECT auth.uid()))
     AND profile.is_active IS TRUE
     AND profile.deleted_at IS NULL
   LIMIT 1;
$$;
DROP FUNCTION IF EXISTS public.switch_active_unit(uuid,uuid);
DO $g$
BEGIN
  IF to_regclass('public.user_active_unit') IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM public.user_active_unit) THEN
      RAISE EXCEPTION 'desfazer recusado: user_active_unit tem dado';
    END IF;
    DROP TABLE public.user_active_unit;
  END IF;
  IF to_regclass('public.user_unit_links') IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM public.user_unit_links) THEN
      RAISE EXCEPTION 'desfazer recusado: user_unit_links tem dado';
    END IF;
    DROP TABLE public.user_unit_links;
  END IF;
END
$g$;
COMMIT;
