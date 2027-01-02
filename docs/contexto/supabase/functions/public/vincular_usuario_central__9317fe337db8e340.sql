CREATE OR REPLACE FUNCTION public.vincular_usuario_central(_user_id uuid, _central_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'operacao exige usuario autenticado' USING ERRCODE = '28000';
  END IF;

  IF NOT (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'dev'::app_role)) THEN
    RAISE EXCEPTION 'somente administrador pode vincular Central' USING ERRCODE = '42501';
  END IF;

  IF _central_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.sicoob_centrais WHERE id = _central_id
  ) THEN
    RAISE EXCEPTION 'central inexistente' USING ERRCODE = '23503';
  END IF;

  UPDATE public.profiles SET central_id = _central_id, updated_at = now()
   WHERE user_id = _user_id OR id = _user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'perfil inexistente' USING ERRCODE = 'P0002';
  END IF;
END;
$function$
