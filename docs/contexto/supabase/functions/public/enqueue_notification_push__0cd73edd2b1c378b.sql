CREATE OR REPLACE FUNCTION public.enqueue_notification_push(_user_id uuid, _title text, _message text, _type text, _category text, _action_url text DEFAULT NULL::text, _metadata jsonb DEFAULT NULL::jsonb)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'vault', 'net'
AS $function$
declare
  v_project_url text;
  v_internal_secret text;
  v_request_id bigint;
begin
  -- Sem destinatario, sem push. A linha in-app ja foi gravada por quem chamou.
  if _user_id is null then
    return null;
  end if;

  select decrypted_secret into v_project_url
  from vault.decrypted_secrets
  where name = 'sicoob_project_url'
  order by updated_at desc
  limit 1;

  select decrypted_secret into v_internal_secret
  from vault.decrypted_secrets
  where name = 'sicoob_internal_function_secret'
  order by updated_at desc
  limit 1;

  v_project_url := rtrim(coalesce(v_project_url, ''), '/');

  -- Entrega e melhor-esforco: a notificacao in-app ja existe, entao falta de
  -- configuracao nunca deve derrubar a transacao de negocio (mudanca de status
  -- de orcamento, pedido novo, aprovacao de desconto).
  if v_project_url !~ '^https://[a-z0-9-]+[.]supabase[.]co$'
     or length(coalesce(v_internal_secret, '')) not between 32 and 512 then
    raise warning 'Push nao enfileirado: Vault sem sicoob_project_url/sicoob_internal_function_secret';
    return null;
  end if;

  select net.http_post(
    url := v_project_url || '/functions/v1/send-notification',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-sicoob-internal-secret', v_internal_secret
    ),
    body := jsonb_strip_nulls(jsonb_build_object(
      'user_id', _user_id,
      'title', left(_title, 500),
      'message', left(_message, 5000),
      'type', coalesce(nullif(left(_type, 50), ''), 'info'),
      'category', coalesce(nullif(left(_category, 50), ''), 'system'),
      'action_url', _action_url,
      'metadata', _metadata
    )),
    timeout_milliseconds := 5000
  ) into v_request_id;

  return v_request_id;
end;
$function$
