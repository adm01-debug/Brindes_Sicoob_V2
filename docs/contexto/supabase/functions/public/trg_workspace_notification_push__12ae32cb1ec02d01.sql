CREATE OR REPLACE FUNCTION public.trg_workspace_notification_push()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
begin
  perform public.enqueue_notification_push(
    NEW.user_id,
    NEW.title,
    NEW.message,
    NEW.type,
    NEW.category,
    NEW.action_url,
    NEW.metadata
  );
  return null;
end;
$function$
