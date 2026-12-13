CREATE OR REPLACE FUNCTION public.revoke_sicoob_brand_competence(p_id uuid, p_reason text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_actor uuid := auth.uid();
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.user_roles ur
     WHERE ur.user_id = v_actor
       AND ur.role::text IN ('admin', 'dev', 'supervisor')
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Só a central revoga competência de marca.';
  END IF;

  IF length(btrim(COALESCE(p_reason, ''))) < 10 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Informe um motivo com ao menos 10 caracteres.';
  END IF;

  UPDATE public.sicoob_brand_competences
     SET revoked_at = now(), revoked_by = v_actor, revocation_reason = trim(p_reason)
   WHERE id = p_id AND revoked_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Competência não encontrada ou já revogada.';
  END IF;
END;
$function$
