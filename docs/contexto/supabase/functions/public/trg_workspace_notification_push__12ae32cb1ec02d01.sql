CREATE OR REPLACE FUNCTION public.trg_workspace_notification_push()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
begin
  -- Eco da própria edge: `send-notification` já entregou o push desta linha.
  -- Enfileirar de novo é o laço. Marca gravada por metadataComEcoDoPush().
  -- `jsonb ? text` devolve NULL quando metadata é NULL, e plpgsql trata NULL
  -- como falso no IF; o coalesce deixa isso explícito em vez de implícito.
  if coalesce(NEW.metadata ? 'push_echo', false) then
    return null;
  end if;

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
