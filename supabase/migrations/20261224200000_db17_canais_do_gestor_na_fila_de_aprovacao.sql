-- DB-17 — Alertas de gestor por Slack/e-mail.
--
-- CAUSA RAIZ: existiam duas configuracoes de notificacao sem ligacao nenhuma.
--   * `pa_notification_settings` (por PA) e a UNICA fonte que
--     `enqueue_sicoob_approval_event` consulta ao montar a fila
--     `sicoob_approval_deliveries`;
--   * `manager_notification_config` (por gestor) e a que a tela
--     `/gestor/aprovacoes` grava pelo `ManagerNotificationChannelsCard`.
-- O gestor ligava Slack/e-mail na tela e nada era enfileirado quando a PA nao
-- tinha canal: a configuracao era decorativa para o fluxo de aprovacao.
--
-- Correcao: a config do gestor entra como fallback da PA, PA primeiro (escopo
-- de unidade, mais especifico) e gestor depois. A fonte fica isolada em
-- `sicoob_approval_channels_for_order`, usada tambem pela reconciliacao, para
-- nao existir um segundo lugar com a regra duplicada.

CREATE OR REPLACE FUNCTION public.sicoob_approval_channels_for_order(p_request_id uuid)
RETURNS TABLE(setting_id uuid, channel text, destination text, source text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  -- 1) Canais configurados pela PA do pedido (fonte preferencial).
  SELECT s.id, s.channel,
         CASE s.channel WHEN 'slack' THEN COALESCE(s.webhook_url,'') ELSE COALESCE(s.recipient_email,'') END,
         'pa'::text
  FROM public.sicoob_approval_requests r
  JOIN public.sicoob_orders o ON o.id = r.order_id
  JOIN public.pa_notification_settings s ON s.pa_id = o.pa_id AND s.is_active IS TRUE
  WHERE r.id = p_request_id
  UNION ALL
  -- 2) Fallback: canais do gestor que responde pela unidade, somente quando a
  --    PA nao tem nenhum canal ativo. `setting_id` fica NULL porque a origem e
  --    por usuario, nao por faixa de PA.
  SELECT NULL, c.channel, c.destination, 'gestor'::text
  FROM public.sicoob_approval_requests r
  JOIN public.sicoob_orders o ON o.id = r.order_id
  CROSS JOIN LATERAL (
    SELECT 'slack'::text AS channel, m.slack_webhook_url AS destination
    FROM public.manager_notification_config m
    WHERE m.slack_enabled IS TRUE AND COALESCE(m.slack_webhook_url,'') <> ''
    ORDER BY m.created_at DESC LIMIT 1
  ) c
  WHERE r.id = p_request_id
    AND NOT EXISTS (
      SELECT 1 FROM public.pa_notification_settings s
      WHERE s.pa_id = o.pa_id AND s.is_active IS TRUE
    )
  UNION ALL
  SELECT NULL, 'email'::text, pr.email, 'gestor'::text
  FROM public.sicoob_approval_requests r
  JOIN public.sicoob_orders o ON o.id = r.order_id
  CROSS JOIN LATERAL (
    SELECT pr2.email
    FROM public.manager_notification_config m
    JOIN public.profiles pr2 ON pr2.user_id = m.user_id
    WHERE m.email_enabled IS TRUE AND COALESCE(pr2.email,'') <> ''
    ORDER BY m.created_at DESC LIMIT 1
  ) pr
  WHERE r.id = p_request_id
    AND NOT EXISTS (
      SELECT 1 FROM public.pa_notification_settings s
      WHERE s.pa_id = o.pa_id AND s.is_active IS TRUE
    );
$$;
REVOKE ALL ON FUNCTION public.sicoob_approval_channels_for_order(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.sicoob_approval_channels_for_order(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.enqueue_sicoob_approval_event(p_request_id uuid, p_event_kind text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_count integer;
BEGIN
  IF p_event_kind IS NULL OR p_event_kind NOT IN ('request_created','escalated_to_board') THEN
    RAISE EXCEPTION 'Evento de aprovação inválido.' USING ERRCODE='22023';
  END IF;
  INSERT INTO public.sicoob_approval_deliveries(
    request_id,setting_id,channel,destination,payload,event_kind,generation,supersedes_delivery_id
  )
  SELECT r.id,s.setting_id,s.channel,s.destination,
    jsonb_build_object(
      'requester_name',COALESCE(p.full_name,'Solicitante'),'amount',r.amount_at_request,
      'reason',COALESCE(r.request_reason,''),'order_id',r.order_id,'event_kind',p_event_kind
    ),p_event_kind,COALESCE(previous.generation,0)+1,previous.id
  FROM public.sicoob_approval_requests r
  CROSS JOIN LATERAL public.sicoob_approval_channels_for_order(r.id) s
  LEFT JOIN LATERAL (
    SELECT full_name FROM public.profiles WHERE user_id=r.requester_id OR id=r.requester_id
    ORDER BY (user_id=r.requester_id) DESC NULLS LAST,id LIMIT 1
  ) p ON true
  LEFT JOIN LATERAL (
    SELECT d.id,d.generation,d.state,d.attempts,d.last_error_code
    FROM public.sicoob_approval_deliveries d
    WHERE d.request_id=r.id AND d.event_kind=p_event_kind AND d.channel=s.channel
    ORDER BY d.generation DESC LIMIT 1
  ) previous ON true
  WHERE r.id=p_request_id AND r.status='pending'
    AND (previous.id IS NULL OR (
      previous.state='cancelled' AND previous.attempts=0 AND previous.last_error_code='source_changed'
    ))
    AND NOT EXISTS (
      SELECT 1 FROM public.sicoob_approval_deliveries d
      WHERE d.request_id=r.id AND d.event_kind=p_event_kind AND d.channel=s.channel
        AND d.destination=s.destination AND d.state<>'cancelled'
    )
  ON CONFLICT(request_id,event_kind,channel,generation) DO NOTHING;
  GET DIAGNOSTICS v_count=ROW_COUNT;
  RETURN v_count;
END;
$$;
REVOKE ALL ON FUNCTION public.enqueue_sicoob_approval_event(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.enqueue_sicoob_approval_event(uuid,text) TO service_role;
