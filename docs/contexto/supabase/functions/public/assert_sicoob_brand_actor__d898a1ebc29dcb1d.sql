CREATE OR REPLACE FUNCTION public.assert_sicoob_brand_actor(p_actor_id uuid, p_order_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles p
     WHERE (p.user_id = p_actor_id OR p.id = p_actor_id)
       AND p.is_active IS TRUE
       AND p.deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'A decisão de arte exige vínculo ativo com a cooperativa.';
  END IF;

  IF NOT public.sicoob_actor_has_brand_competence(p_actor_id, p_order_id) THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'A decisão de arte exige competência de marca (marketing), separada da alçada financeira.';
  END IF;
END;
$function$
