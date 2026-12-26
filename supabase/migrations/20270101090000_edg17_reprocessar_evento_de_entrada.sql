-- EDG-17 (resíduo): reprocessamento de evento de entrada.
--
-- O roteador, a fila com lease/backoff e o cron de 2 em 2 minutos já existem
-- (`20261212030000_edg17_roteador_webhooks_entrada.sql`). O que faltava era
-- reenfileirar um evento encerrado: quando o endpoint do parceiro é corrigido
-- (source_system errado, allowlist de evento, destino fora do ar por mais tempo
-- que o teto de 5 tentativas) o evento ficava em `skipped`/`failed` para sempre
-- e o dado do parceiro continuava parado — o mesmo sintoma da ficha.
--
-- Regra: reenfileirar RESETA o contador e apaga o motivo; sem isso o evento
-- voltaria já no teto e seria descartado no primeiro claim.

CREATE OR REPLACE FUNCTION public.requeue_inbound_webhook_event(
  p_event_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_status text;
  v_anterior text;
BEGIN
  -- service_role (cron/edge) ou administrador: reenfileirar entrega dado de
  -- terceiro ao destino, então não pode ser aberto a qualquer autenticado.
  -- `current_user` e o DONO da funcao (SECURITY DEFINER), nunca o chamador:
  -- quem identifica a origem e `session_user` / o claim do JWT.
  IF session_user <> 'service_role'
     AND auth.role() <> 'service_role'
     AND NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Sem permissão para reprocessar evento de entrada'
      USING ERRCODE = '42501';
  END IF;

  SELECT e.handler_status INTO v_anterior
    FROM public.inbound_webhook_events e
   WHERE e.id = p_event_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Evento de entrada não encontrado: %', p_event_id
      USING ERRCODE = 'P0002';
  END IF;

  IF v_anterior = 'pending' THEN
    RETURN 'pending';
  END IF;

  UPDATE public.inbound_webhook_events e
     SET handler_status = 'pending',
         handler_attempts = 0,
         handler_next_attempt_at = now(),
         handler_leased_until = NULL,
         handler_processed_at = NULL,
         handler_error = CONCAT_WS(' | ',
           'reenfileirado',
           NULLIF(btrim(COALESCE(p_reason, '')), ''),
           'anterior=' || COALESCE(v_anterior, 'desconhecido')
         )
   WHERE e.id = p_event_id;

  RETURN 'pending';
END;
$function$;

COMMENT ON FUNCTION public.requeue_inbound_webhook_event(uuid, text) IS
  'EDG-17: devolve um evento de webhook de entrada ao processamento (reseta tentativas e backoff). Só service_role ou admin.';

REVOKE ALL ON FUNCTION public.requeue_inbound_webhook_event(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.requeue_inbound_webhook_event(uuid, text) TO authenticated, service_role;

-- Índice da tela de eventos: listar por endpoint e estado, mais recente antes.
CREATE INDEX IF NOT EXISTS idx_inbound_webhook_events_endpoint_status
  ON public.inbound_webhook_events (endpoint_id, handler_status, handler_next_attempt_at);
