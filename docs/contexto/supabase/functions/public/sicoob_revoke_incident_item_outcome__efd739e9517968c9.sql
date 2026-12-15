CREATE OR REPLACE FUNCTION public.sicoob_revoke_incident_item_outcome(p_outcome_id uuid)
 RETURNS sicoob_order_item_incident_outcomes
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_row public.sicoob_order_item_incident_outcomes%ROWTYPE;
  v_incident public.sicoob_order_incidents%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '28000', MESSAGE = 'Sessao obrigatoria.';
  END IF;

  SELECT * INTO v_row FROM public.sicoob_order_item_incident_outcomes WHERE id = p_outcome_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Baixa nao encontrada.';
  END IF;

  IF NOT public.sicoob_actor_can_manage_fulfillment(auth.uid(), v_row.order_id) THEN
    RAISE EXCEPTION USING ERRCODE = '42501',
      MESSAGE = 'Apenas quem cuida do atendimento pode estornar baixa.';
  END IF;

  IF NOT v_row.ativo THEN
    RETURN v_row;
  END IF;

  UPDATE public.sicoob_order_item_incident_outcomes
     SET ativo = false, revoked_at = now(), revoked_by = auth.uid()
   WHERE id = p_outcome_id
  RETURNING * INTO v_row;

  SELECT * INTO v_incident FROM public.sicoob_order_incidents WHERE id = v_row.incident_id;

  INSERT INTO public.sicoob_order_incident_events (incident_id, from_status, to_status, solucao, note, actor_id)
  VALUES (v_row.incident_id, v_incident.status, v_incident.status, v_incident.solucao,
          format('Baixa estornada: %s unidade(s)', v_row.quantidade), auth.uid());

  RETURN v_row;
END;
$function$
