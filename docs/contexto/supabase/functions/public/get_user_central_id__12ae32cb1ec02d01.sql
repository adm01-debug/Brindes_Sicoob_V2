CREATE OR REPLACE FUNCTION public.get_user_central_id()
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT central_id FROM public.profiles
   WHERE (user_id = auth.uid() OR id = auth.uid()) AND central_id IS NOT NULL
     AND public.sicoob_actor_is_active(auth.uid())
   LIMIT 1;
$function$
