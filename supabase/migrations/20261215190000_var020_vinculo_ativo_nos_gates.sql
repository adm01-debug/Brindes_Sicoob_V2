-- VAR-020: os gates de telemetria e de conexões ignoravam o vínculo do colaborador.
-- `is_supervisor_or_above` olha apenas `user_roles`, então um supervisor desligado
-- (profile com is_active = false) continuava lendo telemetria e criando/alterando
-- credenciais de integração. Aqui os três helpers `can_*` passam a exigir também
-- `sicoob_actor_is_active`, sem mexer no helper base — que sustenta ~20 policies
-- de storage/telemetria e não pode mudar de comportamento nesta correção.

CREATE OR REPLACE FUNCTION public.can_view_telemetry(_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT public.sicoob_actor_is_active(_user_id)
     AND public.is_supervisor_or_above(_user_id)
$$;

COMMENT ON FUNCTION public.can_view_telemetry(uuid) IS
  'Permite leitura de telemetria, logs de IA, quotas e logs de detecção de bots. Exige vínculo ativo (VAR-020) além do papel dev, supervisor, admin (legado) ou manager (legado).';

CREATE OR REPLACE FUNCTION public.can_view_connections(_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT public.sicoob_actor_is_active(_user_id)
     AND public.is_supervisor_or_above(_user_id)
$$;

COMMENT ON FUNCTION public.can_view_connections(uuid) IS
  'Permite leitura de credenciais de integração, webhooks e controle de IP. Exige vínculo ativo (VAR-020) além do papel dev, supervisor, admin (legado) ou manager (legado).';

CREATE OR REPLACE FUNCTION public.can_manage_connections(_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT public.sicoob_actor_is_active(_user_id)
     AND public.is_supervisor_or_above(_user_id)
$$;

COMMENT ON FUNCTION public.can_manage_connections(uuid) IS
  'Permite criar/alterar/excluir credenciais de integração, webhooks e controle de IP. Exige vínculo ativo (VAR-020); mesma alçada que can_view_connections.';

GRANT EXECUTE ON FUNCTION public.can_view_telemetry(uuid)    TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.can_view_connections(uuid)  TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.can_manage_connections(uuid) TO authenticated, anon;
