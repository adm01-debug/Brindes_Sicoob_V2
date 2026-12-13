CREATE OR REPLACE FUNCTION public.sicoob_actor_has_brand_competence(p_actor_id uuid, p_order_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_cooperative_id uuid;
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.user_roles ur
     WHERE ur.user_id = p_actor_id
       AND ur.role::text IN ('admin', 'dev', 'supervisor')
  ) THEN
    RETURN true;
  END IF;

  SELECT cooperative_id INTO v_cooperative_id
    FROM public.sicoob_orders WHERE id = p_order_id;

  IF EXISTS (
    SELECT 1 FROM public.sicoob_brand_competences bc
     WHERE bc.user_id = p_actor_id
       AND bc.revoked_at IS NULL
       AND (bc.cooperative_id IS NULL OR bc.cooperative_id = v_cooperative_id)
  ) THEN
    RETURN true;
  END IF;

  -- Delegação ativa de 'decide_artwork': só vale se o delegante continuar
  -- com a competência de marca agora (a autoridade nunca é copiada).
  RETURN EXISTS (
    SELECT 1 FROM public.sicoob_approval_delegations d
     WHERE d.delegate_id = p_actor_id
       AND d.revoked_at IS NULL
       AND now() BETWEEN d.starts_at AND d.ends_at
       AND 'decide_artwork' = ANY(d.competencies)
       AND d.cooperative_id = v_cooperative_id
       AND EXISTS (
         SELECT 1 FROM public.sicoob_brand_competences bc2
          WHERE bc2.user_id = d.delegator_id
            AND bc2.revoked_at IS NULL
            AND (bc2.cooperative_id IS NULL OR bc2.cooperative_id = v_cooperative_id)
       )
  );
END;
$function$
