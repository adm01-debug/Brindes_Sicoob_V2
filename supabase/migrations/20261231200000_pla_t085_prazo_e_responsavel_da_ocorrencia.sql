-- PLA-T085 (parte que faltava): prazo e responsavel na ocorrencia.
--
-- O protocolo, o fluxo de status, a solucao (reposicao/coleta/credito/reembolso) e a
-- reabertura em 30 dias ja existiam no PLB-27. O que faltava da ficha PLA-T085 era
-- "responsavel, prazo": sem prazo a ocorrencia fica aberta para sempre e sem responsavel
-- ninguem e cobrado. Esta migration acrescenta os dois e o alerta de vencimento.

ALTER TABLE public.sicoob_order_incidents
  ADD COLUMN IF NOT EXISTS responsavel_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS prazo_em timestamptz,
  ADD COLUMN IF NOT EXISTS alerta_prazo_em timestamptz;

CREATE INDEX IF NOT EXISTS sicoob_order_incidents_responsavel_idx
  ON public.sicoob_order_incidents (responsavel_id, prazo_em)
  WHERE status IN ('aberta', 'em_analise', 'aguardando_cooperado', 'reaberta');

CREATE INDEX IF NOT EXISTS sicoob_order_incidents_prazo_idx
  ON public.sicoob_order_incidents (prazo_em)
  WHERE prazo_em IS NOT NULL
    AND status IN ('aberta', 'em_analise', 'aguardando_cooperado', 'reaberta');

COMMENT ON COLUMN public.sicoob_order_incidents.responsavel_id IS
  'PLA-T085: pessoa responsavel por resolver a ocorrencia. Nula = sem dono, aparece na fila de cobranca.';
COMMENT ON COLUMN public.sicoob_order_incidents.prazo_em IS
  'PLA-T085: prazo combinado para resposta ao cooperado.';
COMMENT ON COLUMN public.sicoob_order_incidents.alerta_prazo_em IS
  'PLA-T085: quando o alerta de vencimento ja foi emitido, para nao repetir a cada hora.';

-- Ocorrencia resolvida ou recusada nao tem mais prazo a cobrar.
CREATE OR REPLACE FUNCTION public.sicoob_order_incident_prazo_before_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
BEGIN
  IF NEW.status IN ('resolvida', 'recusada') THEN
    NEW.prazo_em := NULL;
    NEW.alerta_prazo_em := NULL;
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS sicoob_order_incidents_prazo_before_write ON public.sicoob_order_incidents;
CREATE TRIGGER sicoob_order_incidents_prazo_before_write
  BEFORE INSERT OR UPDATE ON public.sicoob_order_incidents
  FOR EACH ROW EXECUTE FUNCTION public.sicoob_order_incident_prazo_before_write();

-- Quem enxerga o pedido troca responsavel e prazo. A atribuicao tem que ser rapida:
-- obrigar passar pelo fluxo de status faria o operador nao atribuir nunca.
CREATE OR REPLACE FUNCTION public.sicoob_assign_order_incident(
  p_incident_id uuid,
  p_responsavel_id uuid DEFAULT NULL,
  p_prazo_em timestamptz DEFAULT NULL
)
RETURNS public.sicoob_order_incidents
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_row public.sicoob_order_incidents%ROWTYPE;
  v_anterior uuid;
  v_prazo_anterior timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'sicoob_assign_order_incident: sessao obrigatoria' USING ERRCODE = '28000';
  END IF;

  SELECT * INTO v_row FROM public.sicoob_order_incidents WHERE id = p_incident_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'sicoob_assign_order_incident: ocorrencia inexistente' USING ERRCODE = 'P0002';
  END IF;

  IF NOT public.sicoob_current_actor_can_read_order(v_row.order_id) THEN
    RAISE EXCEPTION 'sicoob_assign_order_incident: sem acesso ao pedido' USING ERRCODE = '42501';
  END IF;

  IF v_row.status IN ('resolvida', 'recusada') THEN
    RAISE EXCEPTION 'sicoob_assign_order_incident: ocorrencia encerrada nao recebe prazo'
      USING ERRCODE = '22023';
  END IF;

  IF p_prazo_em IS NOT NULL AND p_prazo_em < now() - interval '1 day' THEN
    RAISE EXCEPTION 'sicoob_assign_order_incident: prazo no passado' USING ERRCODE = '22023';
  END IF;

  v_anterior := v_row.responsavel_id;
  v_prazo_anterior := v_row.prazo_em;

  UPDATE public.sicoob_order_incidents
     SET responsavel_id = p_responsavel_id,
         prazo_em = p_prazo_em,
         alerta_prazo_em = CASE
           WHEN p_prazo_em IS DISTINCT FROM v_prazo_anterior THEN NULL
           ELSE alerta_prazo_em
         END
   WHERE id = p_incident_id
  RETURNING * INTO v_row;

  -- A trilha registra a troca mesmo sem mudanca de status: e a unica prova de quem
  -- prometeu o prazo e quando.
  IF v_anterior IS DISTINCT FROM p_responsavel_id OR v_prazo_anterior IS DISTINCT FROM p_prazo_em THEN
    INSERT INTO public.sicoob_order_incident_events (incident_id, from_status, to_status, note, actor_id)
    VALUES (
      p_incident_id,
      v_row.status,
      v_row.status,
      format(
        'atribuicao: responsavel %s -> %s; prazo %s -> %s',
        coalesce(v_anterior::text, 'ninguem'),
        coalesce(p_responsavel_id::text, 'ninguem'),
        coalesce(to_char(v_prazo_anterior AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI'), 'sem prazo'),
        coalesce(to_char(p_prazo_em AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI'), 'sem prazo')
      ),
      auth.uid()
    );
  END IF;

  RETURN v_row;
END;
$function$;

REVOKE ALL ON FUNCTION public.sicoob_assign_order_incident(uuid, uuid, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sicoob_assign_order_incident(uuid, uuid, timestamptz) TO authenticated, service_role;

-- Fila de cobranca: ocorrencias abertas com prazo estourado, para quem enxerga o pedido.
CREATE OR REPLACE FUNCTION public.sicoob_order_incidents_em_atraso(p_limit integer DEFAULT 50)
RETURNS TABLE (
  id uuid,
  order_id uuid,
  protocol text,
  categoria text,
  status text,
  prazo_em timestamptz,
  horas_atraso integer,
  responsavel_id uuid,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  SELECT i.id,
         i.order_id,
         i.protocol,
         i.categoria,
         i.status,
         i.prazo_em,
         (extract(epoch FROM (now() - i.prazo_em)) / 3600)::integer AS horas_atraso,
         i.responsavel_id,
         i.created_at
    FROM public.sicoob_order_incidents i
   WHERE i.status IN ('aberta', 'em_analise', 'aguardando_cooperado', 'reaberta')
     AND i.prazo_em IS NOT NULL
     AND i.prazo_em < now()
     AND public.sicoob_current_actor_can_read_order(i.order_id)
   ORDER BY i.prazo_em ASC
   LIMIT greatest(1, least(coalesce(p_limit, 50), 200));
$function$;

REVOKE ALL ON FUNCTION public.sicoob_order_incidents_em_atraso(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sicoob_order_incidents_em_atraso(integer) TO authenticated, service_role;

COMMENT ON FUNCTION public.sicoob_assign_order_incident(uuid, uuid, timestamptz) IS
  'PLA-T085: define responsavel e prazo da ocorrencia; registra a troca na trilha.';
COMMENT ON FUNCTION public.sicoob_order_incidents_em_atraso(integer) IS
  'PLA-T085: ocorrencias abertas com prazo vencido, ordenadas pelo mais atrasado.';
