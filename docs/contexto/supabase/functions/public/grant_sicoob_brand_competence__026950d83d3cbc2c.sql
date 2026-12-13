CREATE OR REPLACE FUNCTION public.grant_sicoob_brand_competence(p_user_id uuid, p_cooperative_id uuid DEFAULT NULL::uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_id uuid;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.user_roles ur
     WHERE ur.user_id = v_actor
       AND ur.role::text IN ('admin', 'dev', 'supervisor')
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Só a central concede competência de marca.';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.profiles p WHERE (p.user_id = p_user_id OR p.id = p_user_id) AND p.is_active IS TRUE) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Usuário inativo ou inexistente.';
  END IF;

  UPDATE public.sicoob_brand_competences
     SET revoked_at = now(), revoked_by = v_actor, revocation_reason = 'Substituída por nova concessão'
   WHERE user_id = p_user_id
     AND revoked_at IS NULL
     AND cooperative_id IS NOT DISTINCT FROM p_cooperative_id;

  INSERT INTO public.sicoob_brand_competences (user_id, cooperative_id, granted_by)
  VALUES (p_user_id, p_cooperative_id, v_actor)
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$function$
