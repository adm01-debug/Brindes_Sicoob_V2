-- ADM-22/ADM-27: notificacao de negocio nunca virava Web Push.
--
-- Os triggers de `quotes`, `orders`, `quote_approval_tokens` e
-- `discount_approval_requests` inseriam direto em `workspace_notifications`.
-- A edge `send-notification` respeita `notification_preferences` (DND, digest),
-- grava `notification_logs` e entrega Web Push nos dispositivos inscritos em
-- `push_subscriptions` - mas nada a chamava, entao os tres recursos nunca eram
-- exercitados em producao. `push_subscriptions` e `notification_logs` estavam
-- com 0 linhas e `sicoob-approval-notifications` so notificava por Slack/e-mail.
--
-- A entrega passa a ser feita por um unico ponto: o trigger grava a linha
-- in-app (inalterado) e enfileira a chamada HTTP da edge. A edge continua sendo
-- a dona da regra de preferencia - o banco nao duplica DND nem digest.

create or replace function public.enqueue_notification_push(
  _user_id uuid,
  _title text,
  _message text,
  _type text,
  _category text,
  _action_url text default null,
  _metadata jsonb default null
)
returns bigint
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'vault', 'net'
as $function$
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
$function$;

revoke all on function public.enqueue_notification_push(uuid, text, text, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.enqueue_notification_push(uuid, text, text, text, text, text, jsonb) to service_role;

-- Rede de seguranca: qualquer notificacao in-app que chegue em
-- `workspace_notifications` (inclusive de edges futuras) tambem entra no push.
-- Roda depois do insert e nao altera a linha, entao nao ha risco de recursao.
create or replace function public.trg_workspace_notification_push()
returns trigger
language plpgsql
security definer
set search_path to 'pg_catalog', 'public'
as $function$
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
$function$;

revoke all on function public.trg_workspace_notification_push() from public, anon, authenticated;

drop trigger if exists trg_workspace_notification_push on public.workspace_notifications;
create trigger trg_workspace_notification_push
  after insert on public.workspace_notifications
  for each row
  execute function public.trg_workspace_notification_push();
