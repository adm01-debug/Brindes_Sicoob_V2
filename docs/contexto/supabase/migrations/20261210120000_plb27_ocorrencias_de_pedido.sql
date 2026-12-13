-- PLB-27: pedido com avaria, falta ou item trocado nao tinha onde ser registrado.
-- O cooperado ficava sem protocolo, o pedido travava e a cooperativa cobrava por fora.
-- Aqui ficam a ocorrencia, a maquina de estados no servidor e a trilha de eventos.

CREATE SEQUENCE IF NOT EXISTS public.sicoob_order_incident_seq;

CREATE TABLE IF NOT EXISTS public.sicoob_order_incidents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.sicoob_orders(id) ON DELETE CASCADE,
  order_item_id uuid REFERENCES public.sicoob_order_items(id) ON DELETE SET NULL,
  protocol text UNIQUE,
  categoria text NOT NULL CHECK (categoria IN ('avaria', 'falta', 'troca', 'atraso', 'divergencia')),
  status text NOT NULL DEFAULT 'aberta'
    CHECK (status IN ('aberta', 'em_analise', 'aguardando_cooperado', 'resolvida', 'recusada', 'reaberta')),
  descricao text NOT NULL CHECK (char_length(btrim(descricao)) BETWEEN 10 AND 4000),
  evidencias jsonb NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(evidencias) = 'array' AND jsonb_array_length(evidencias) <= 5),
  solucao text CHECK (solucao IS NULL OR solucao IN ('reposicao', 'coleta', 'credito', 'reembolso', 'sem_acao')),
  solucao_detalhe text,
  aberto_por uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  resolvido_por uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  resolvido_em timestamptz,
  discordancia_motivo text,
  reaberto_em timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS sicoob_order_incidents_order_idx
  ON public.sicoob_order_incidents (order_id, created_at DESC);

CREATE INDEX IF NOT EXISTS sicoob_order_incidents_abertas_idx
  ON public.sicoob_order_incidents (status)
  WHERE status IN ('aberta', 'em_analise', 'aguardando_cooperado', 'reaberta');

CREATE TABLE IF NOT EXISTS public.sicoob_order_incident_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES public.sicoob_order_incidents(id) ON DELETE CASCADE,
  from_status text,
  to_status text NOT NULL,
  solucao text,
  note text,
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS sicoob_order_incident_events_incident_idx
  ON public.sicoob_order_incident_events (incident_id, created_at);

CREATE OR REPLACE FUNCTION public.sicoob_order_incident_before_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
BEGIN
  IF NEW.protocol IS NULL THEN
    NEW.protocol := 'SIC-OC-' || to_char(now(), 'YYYY') || '-' ||
      lpad(nextval('public.sicoob_order_incident_seq')::text, 5, '0');
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS sicoob_order_incidents_before_write ON public.sicoob_order_incidents;
CREATE TRIGGER sicoob_order_incidents_before_write
  BEFORE INSERT OR UPDATE ON public.sicoob_order_incidents
  FOR EACH ROW EXECUTE FUNCTION public.sicoob_order_incident_before_write();

ALTER TABLE public.sicoob_order_incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sicoob_order_incident_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.sicoob_order_incidents FROM anon;
REVOKE ALL ON public.sicoob_order_incident_events FROM anon;

-- Leitura acompanha a leitura do pedido: quem nao pode ver o pedido nao ve a ocorrencia.
-- Escrita so pelas RPCs abaixo, que checam a competencia de quem age.
CREATE POLICY "sicoob_order_incidents_le"
  ON public.sicoob_order_incidents FOR SELECT TO authenticated
  USING (public.sicoob_current_actor_can_read_order(order_id));

CREATE POLICY "sicoob_order_incident_events_le"
  ON public.sicoob_order_incident_events FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.sicoob_order_incidents i
    WHERE i.id = incident_id AND public.sicoob_current_actor_can_read_order(i.order_id)
  ));

CREATE OR REPLACE FUNCTION public.sicoob_open_order_incident(
  p_order_id uuid,
  p_categoria text,
  p_descricao text,
  p_item_id uuid DEFAULT NULL,
  p_evidencias jsonb DEFAULT '[]'::jsonb
)
RETURNS public.sicoob_order_incidents
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_order public.sicoob_orders%ROWTYPE;
  v_row public.sicoob_order_incidents%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '28000', MESSAGE = 'Sessao obrigatoria para abrir ocorrencia.';
  END IF;

  IF NOT public.sicoob_current_actor_can_read_order(p_order_id) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Sem acesso a este pedido.';
  END IF;

  SELECT * INTO v_order FROM public.sicoob_orders WHERE id = p_order_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Pedido nao encontrado.';
  END IF;

  IF v_order.status IN ('draft', 'cancelled') THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Pedido em rascunho ou cancelado nao aceita ocorrencia.';
  END IF;

  IF p_categoria NOT IN ('avaria', 'falta', 'troca', 'atraso', 'divergencia') THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Categoria de ocorrencia invalida.';
  END IF;

  IF p_item_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.sicoob_order_items WHERE id = p_item_id AND order_id = p_order_id
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Item nao pertence a este pedido.';
  END IF;

  INSERT INTO public.sicoob_order_incidents (
    order_id, order_item_id, categoria, descricao, evidencias, aberto_por
  ) VALUES (
    p_order_id, p_item_id, p_categoria, btrim(p_descricao), COALESCE(p_evidencias, '[]'::jsonb), auth.uid()
  )
  RETURNING * INTO v_row;

  INSERT INTO public.sicoob_order_incident_events (incident_id, from_status, to_status, note, actor_id)
  VALUES (v_row.id, NULL, v_row.status, 'Ocorrencia aberta', auth.uid());

  RETURN v_row;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sicoob_transition_order_incident(
  p_incident_id uuid,
  p_to_status text,
  p_solucao text DEFAULT NULL,
  p_note text DEFAULT NULL
)
RETURNS public.sicoob_order_incidents
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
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
$function$;

REVOKE ALL ON FUNCTION public.sicoob_open_order_incident(uuid, text, text, uuid, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.sicoob_transition_order_incident(uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sicoob_open_order_incident(uuid, text, text, uuid, jsonb) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.sicoob_transition_order_incident(uuid, text, text, text) TO authenticated, service_role;

COMMENT ON TABLE public.sicoob_order_incidents IS
  'PLB-27: ocorrencia de avaria, falta, troca, atraso ou divergencia em pedido Sicoob, com protocolo e solucao.';
