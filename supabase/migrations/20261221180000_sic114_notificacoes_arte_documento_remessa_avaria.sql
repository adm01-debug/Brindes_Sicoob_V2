-- SIC-114: arte, documento, remessa e avaria aconteciam sem avisar ninguem.
--
-- A tabela `notifications` e individual (`user_id`). O que faltava era uma
-- forma de avisar o *time*, sem o navegador escolher quem. Esta funcao
-- resolve os destinatarios no servidor, a partir do papel, e grava uma linha
-- por destinatario — o mesmo desenho de `notifications` que a central de
-- notificacoes ja le, sem tabela paralela.
--
-- DECLARADO: a funcao usa SECURITY DEFINER porque a policy de INSERT da tabela
-- aceita qualquer usuario; ela nao amplia o que o chamador pode ver, apenas
-- grava avisos para outros usuarios. Por isso o EXECUTE e restrito a
-- `authenticated` (a interface) e a `service_role` (automacoes), e a funcao
-- fixa `search_path`.

CREATE OR REPLACE FUNCTION public.notify_internal_event(
  p_title TEXT,
  p_message TEXT,
  p_type TEXT DEFAULT 'info',
  p_category TEXT DEFAULT 'sistema',
  p_priority INT DEFAULT 0,
  p_channels TEXT[] DEFAULT ARRAY['in_app']::TEXT[],
  p_action_url TEXT DEFAULT NULL,
  p_source_system TEXT DEFAULT 'compras',
  p_source_entity_type TEXT DEFAULT NULL,
  p_source_entity_id UUID DEFAULT NULL,
  p_roles TEXT[] DEFAULT ARRAY['admin','manager']::TEXT[]
)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_total INT := 0;
  v_papeis public.app_role[];
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'notify_internal_event: sessao obrigatoria';
  END IF;

  IF p_title IS NULL OR btrim(p_title) = '' OR p_message IS NULL OR btrim(p_message) = '' THEN
    RAISE EXCEPTION 'notify_internal_event: titulo e mensagem sao obrigatorios';
  END IF;

  -- A autoridade de papel neste banco e `user_roles` (enum `app_role`):
  -- `public.roles` nao existe e `profiles` nao tem `role_id`. Papel
  -- desconhecido e ignorado em vez de derrubar a chamada.
  SELECT COALESCE(array_agg(DISTINCT r::public.app_role), ARRAY[]::public.app_role[])
    INTO v_papeis
    FROM unnest(p_roles) AS r
   WHERE r IN (SELECT unnest(enum_range(NULL::public.app_role))::text);
  WITH destinatarios AS (
    SELECT DISTINCT ur.user_id
    FROM public.user_roles ur
    JOIN public.profiles p ON p.user_id = ur.user_id
    WHERE ur.role = ANY (v_papeis)
      AND ur.user_id <> v_caller
      AND p.deleted_at IS NULL
  ), inseridos AS (
    INSERT INTO public.notifications (
      user_id, title, message, type, category, source_system,
      source_entity_type, source_entity_id, channels, priority, action_url
    )
    SELECT
      d.user_id, p_title, p_message, p_type, p_category, p_source_system,
      p_source_entity_type, p_source_entity_id, p_channels, p_priority, p_action_url
    FROM destinatarios d
    RETURNING 1
  )
  SELECT count(*) INTO v_total FROM inseridos;

  RETURN v_total;
END;
$$;

COMMENT ON FUNCTION public.notify_internal_event(TEXT, TEXT, TEXT, TEXT, INT, TEXT[], TEXT, TEXT, TEXT, UUID, TEXT[])
  IS 'SIC-114: grava um aviso para os usuarios dos papeis indicados (o chamador fica de fora).';

REVOKE ALL ON FUNCTION public.notify_internal_event(TEXT, TEXT, TEXT, TEXT, INT, TEXT[], TEXT, TEXT, TEXT, UUID, TEXT[])
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.notify_internal_event(TEXT, TEXT, TEXT, TEXT, INT, TEXT[], TEXT, TEXT, TEXT, UUID, TEXT[])
  TO authenticated, service_role;
