CREATE OR REPLACE FUNCTION public.sicoob_transition_order_incident(p_incident_id uuid, p_to_status text, p_solucao text DEFAULT NULL::text, p_note text DEFAULT NULL::text)
 RETURNS sicoob_order_incidents
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_row public.sicoob_order_incidents%ROWTYPE;
  v_from text;
  v_gestor boolean;
  v_permitido text[];
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '28000', MESSAGE = 'Sessao obrigatoria.';
  END IF;

  SELECT * INTO v_row FROM public.sicoob_order_incidents WHERE id = p_incident_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Ocorrencia nao encontrada.';
  END IF;

  IF NOT public.sicoob_current_actor_can_read_order(v_row.order_id) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Sem acesso a este pedido.';
  END IF;

  v_permitido := CASE v_row.status
    WHEN 'aberta' THEN ARRAY['em_analise', 'recusada']
    WHEN 'reaberta' THEN ARRAY['em_analise', 'recusada']
    WHEN 'em_analise' THEN ARRAY['aguardando_cooperado', 'resolvida', 'recusada']
    WHEN 'aguardando_cooperado' THEN ARRAY['em_analise', 'resolvida', 'recusada']
    WHEN 'resolvida' THEN ARRAY['reaberta']
    WHEN 'recusada' THEN ARRAY['reaberta']
    ELSE ARRAY[]::text[]
  END;

  IF NOT (p_to_status = ANY (v_permitido)) THEN
    RAISE EXCEPTION USING ERRCODE = '22023',
      MESSAGE = format('Transicao invalida: %s -> %s.', v_row.status, p_to_status);
  END IF;

  IF p_to_status = 'reaberta' AND COALESCE(btrim(p_note), '') = '' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Reabrir exige o motivo da discordancia.';
  END IF;

  IF p_to_status = 'reaberta' AND v_row.resolvido_em IS NOT NULL
     AND v_row.resolvido_em < now() - interval '30 days' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Prazo de reabertura (30 dias) vencido.';
  END IF;

  IF p_to_status = 'resolvida' AND COALESCE(p_solucao, '') NOT IN
     ('reposicao', 'coleta', 'credito', 'reembolso', 'sem_acao') THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Resolver exige a solucao aplicada.';
  END IF;

  -- Resolver ou recusar mexe em dinheiro e em reenvio: so quem cuida do atendimento decide.
  IF p_to_status IN ('resolvida', 'recusada') THEN
    v_gestor := public.sicoob_actor_can_manage_fulfillment(auth.uid(), v_row.order_id);
    IF NOT v_gestor THEN
      RAISE EXCEPTION USING ERRCODE = '42501',
        MESSAGE = 'Apenas quem cuida do atendimento pode resolver ou recusar.';
    END IF;
  END IF;

  v_from := v_row.status;

  UPDATE public.sicoob_order_incidents SET
    status = p_to_status,
    solucao = CASE WHEN p_to_status = 'resolvida' THEN p_solucao ELSE solucao END,
    solucao_detalhe = CASE WHEN p_to_status = 'resolvida' THEN NULLIF(btrim(p_note), '') ELSE solucao_detalhe END,
    resolvido_por = CASE WHEN p_to_status = 'resolvida' THEN auth.uid() ELSE resolvido_por END,
    resolvido_em = CASE WHEN p_to_status = 'resolvida' THEN now() ELSE resolvido_em END,
    discordancia_motivo = CASE WHEN p_to_status = 'reaberta' THEN btrim(p_note) ELSE discordancia_motivo END,
    reaberto_em = CASE WHEN p_to_status = 'reaberta' THEN now() ELSE reaberto_em END
  WHERE id = p_incident_id
  RETURNING * INTO v_row;

  INSERT INTO public.sicoob_order_incident_events (incident_id, from_status, to_status, solucao, note, actor_id)
  VALUES (p_incident_id, v_from, p_to_status, p_solucao, NULLIF(btrim(p_note), ''), auth.uid());

  RETURN v_row;
END;
$function$
