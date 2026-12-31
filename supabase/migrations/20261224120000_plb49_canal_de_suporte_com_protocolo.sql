-- PLB-49: a Central de Ajuda mandava "fale com o administrador", sem canal e sem
-- protocolo. Quem travava numa duvida de verba, arte ou entrega nao tinha onde
-- registrar, e o atendimento acontecia por fora do sistema (WhatsApp pessoal),
-- sem histórico nem prazo.
--
-- Aqui ficam o chamado, o protocolo legivel e a trilha de eventos. O cooperado
-- abre pelo portal; a resposta sai pelo proprio chamado.

CREATE SEQUENCE IF NOT EXISTS public.support_ticket_seq;

CREATE TABLE IF NOT EXISTS public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  protocol text UNIQUE,
  assunto text NOT NULL CHECK (char_length(btrim(assunto)) BETWEEN 5 AND 160),
  categoria text NOT NULL DEFAULT 'outro'
    CHECK (categoria IN ('quantidade', 'arte', 'verba', 'entrega', 'acesso', 'orcamento', 'outro')),
  prioridade text NOT NULL DEFAULT 'normal'
    CHECK (prioridade IN ('baixa', 'normal', 'alta')),
  status text NOT NULL DEFAULT 'aberto'
    CHECK (status IN ('aberto', 'em_atendimento', 'aguardando_cooperado', 'resolvido', 'cancelado')),
  descricao text NOT NULL CHECK (char_length(btrim(descricao)) BETWEEN 10 AND 4000),
  pagina text,
  referencia text,
  aberto_por uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  aberto_por_email text,
  atendente_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  resolvido_em timestamptz,
  solucao text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS support_tickets_autor_idx
  ON public.support_tickets (aberto_por, created_at DESC);

CREATE INDEX IF NOT EXISTS support_tickets_abertos_idx
  ON public.support_tickets (status, prioridade DESC, created_at)
  WHERE status IN ('aberto', 'em_atendimento', 'aguardando_cooperado');

CREATE TABLE IF NOT EXISTS public.support_ticket_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  from_status text,
  to_status text,
  note text CHECK (note IS NULL OR char_length(note) <= 4000),
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  visivel_ao_cooperado boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS support_ticket_events_ticket_idx
  ON public.support_ticket_events (ticket_id, created_at);

CREATE OR REPLACE FUNCTION public.support_ticket_before_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
BEGIN
  IF NEW.protocol IS NULL THEN
    NEW.protocol := 'SUP-' || to_char(now(), 'YYYY') || '-' ||
      lpad(nextval('public.support_ticket_seq')::text, 5, '0');
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS support_tickets_before_write ON public.support_tickets;
CREATE TRIGGER support_tickets_before_write
  BEFORE INSERT OR UPDATE ON public.support_tickets
  FOR EACH ROW EXECUTE FUNCTION public.support_ticket_before_write();

-- Funcao de gatilho: nunca e chamada direto. Sem isto ela nasce executavel por
-- PUBLIC (logo por anon), porque o Postgres concede EXECUTE a PUBLIC por padrao.
REVOKE ALL ON FUNCTION public.support_ticket_before_write() FROM PUBLIC, anon, authenticated;

ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_ticket_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.support_tickets FROM anon;
REVOKE ALL ON public.support_ticket_events FROM anon;
GRANT SELECT ON public.support_tickets TO authenticated;
GRANT SELECT ON public.support_ticket_events TO authenticated;

-- O cooperado ve os proprios chamados; supervisor/admin ve todos.
DROP POLICY IF EXISTS "support_tickets_le_proprios_ou_admin" ON public.support_tickets;
DROP POLICY IF EXISTS "support_ticket_events_le" ON public.support_ticket_events;

CREATE POLICY "support_tickets_le_proprios_ou_admin"
  ON public.support_tickets FOR SELECT TO authenticated
  USING (aberto_por = auth.uid() OR public.is_supervisor_or_above());

CREATE POLICY "support_ticket_events_le"
  ON public.support_ticket_events FOR SELECT TO authenticated
  USING (
    visivel_ao_cooperado
    AND EXISTS (
      SELECT 1 FROM public.support_tickets t
      WHERE t.id = ticket_id
        AND (t.aberto_por = auth.uid() OR public.is_supervisor_or_above())
    )
  );

-- Abertura pelo cooperado: o autor vem da sessao, nunca do corpo da chamada.
CREATE OR REPLACE FUNCTION public.support_open_ticket(
  p_assunto text,
  p_categoria text,
  p_descricao text,
  p_pagina text DEFAULT NULL,
  p_referencia text DEFAULT NULL,
  p_prioridade text DEFAULT 'normal'
)
RETURNS public.support_tickets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_email text;
  v_row public.support_tickets%ROWTYPE;
  v_abertos integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '28000', MESSAGE = 'Sessao obrigatoria para abrir chamado.';
  END IF;

  -- Teto anti-abuso: 20 chamados abertos por pessoa.
  SELECT count(*) INTO v_abertos
  FROM public.support_tickets
  WHERE aberto_por = auth.uid()
    AND status IN ('aberto', 'em_atendimento', 'aguardando_cooperado');
  IF v_abertos >= 20 THEN
    RAISE EXCEPTION USING ERRCODE = '54000',
      MESSAGE = 'Limite de 20 chamados abertos. Conclua os anteriores antes de abrir outro.';
  END IF;

  SELECT email INTO v_email FROM auth.users WHERE id = auth.uid();

  INSERT INTO public.support_tickets (
    assunto, categoria, prioridade, descricao, pagina, referencia, aberto_por, aberto_por_email
  ) VALUES (
    btrim(p_assunto),
    p_categoria,
    COALESCE(p_prioridade, 'normal'),
    btrim(p_descricao),
    NULLIF(btrim(COALESCE(p_pagina, '')), ''),
    NULLIF(btrim(COALESCE(p_referencia, '')), ''),
    auth.uid(),
    v_email
  )
  RETURNING * INTO v_row;

  INSERT INTO public.support_ticket_events (ticket_id, from_status, to_status, note, actor_id)
  VALUES (v_row.id, NULL, 'aberto', 'Chamado aberto pelo cooperado.', auth.uid());

  RETURN v_row;
END;
$function$;

-- Resposta do cooperado: so no proprio chamado e so enquanto ele nao esta encerrado.
CREATE OR REPLACE FUNCTION public.support_reply_ticket(p_ticket_id uuid, p_note text)
RETURNS public.support_ticket_events
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_ticket public.support_tickets%ROWTYPE;
  v_row public.support_ticket_events%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '28000', MESSAGE = 'Sessao obrigatoria.';
  END IF;

  SELECT * INTO v_ticket FROM public.support_tickets WHERE id = p_ticket_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Chamado nao encontrado.';
  END IF;
  IF v_ticket.aberto_por <> auth.uid() THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Chamado de outra pessoa.';
  END IF;
  IF v_ticket.status IN ('resolvido', 'cancelado') THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Chamado encerrado; abra um novo.';
  END IF;
  IF char_length(btrim(COALESCE(p_note, ''))) < 2 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Escreva a resposta.';
  END IF;

  INSERT INTO public.support_ticket_events (ticket_id, note, actor_id)
  VALUES (p_ticket_id, btrim(p_note), auth.uid())
  RETURNING * INTO v_row;

  -- Quem responde e o cooperado: o atendimento volta para a fila.
  UPDATE public.support_tickets
  SET status = 'aberto', resolvido_em = NULL
  WHERE id = p_ticket_id AND status = 'aguardando_cooperado';

  RETURN v_row;
END;
$function$;

-- Atendimento: muda status e responde. Exige supervisor ou acima.
CREATE OR REPLACE FUNCTION public.support_update_ticket(
  p_ticket_id uuid,
  p_status text DEFAULT NULL,
  p_note text DEFAULT NULL,
  p_solucao text DEFAULT NULL,
  p_visivel_ao_cooperado boolean DEFAULT true
)
RETURNS public.support_tickets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_antes public.support_tickets%ROWTYPE;
  v_row public.support_tickets%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '28000', MESSAGE = 'Sessao obrigatoria.';
  END IF;
  IF NOT public.is_supervisor_or_above() THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Apenas supervisao atende chamados.';
  END IF;
  IF p_status IS NOT NULL AND p_status NOT IN
    ('aberto', 'em_atendimento', 'aguardando_cooperado', 'resolvido', 'cancelado') THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Status invalido.';
  END IF;

  SELECT * INTO v_antes FROM public.support_tickets WHERE id = p_ticket_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Chamado nao encontrado.';
  END IF;

  UPDATE public.support_tickets
  SET status = COALESCE(p_status, status),
      solucao = COALESCE(p_solucao, solucao),
      atendente_id = auth.uid(),
      resolvido_em = CASE
        WHEN COALESCE(p_status, status) = 'resolvido' THEN now()
        ELSE NULL
      END
  WHERE id = p_ticket_id
  RETURNING * INTO v_row;

  IF (p_note IS NOT NULL AND char_length(btrim(p_note)) > 0)
     OR v_row.status IS DISTINCT FROM v_antes.status THEN
    INSERT INTO public.support_ticket_events (
      ticket_id, from_status, to_status, note, actor_id, visivel_ao_cooperado
    ) VALUES (
      p_ticket_id, v_antes.status, v_row.status,
      NULLIF(btrim(COALESCE(p_note, '')), ''), auth.uid(),
      COALESCE(p_visivel_ao_cooperado, true)
    );
  END IF;

  RETURN v_row;
END;
$function$;

REVOKE ALL ON FUNCTION public.support_open_ticket(text, text, text, text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.support_reply_ticket(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.support_update_ticket(uuid, text, text, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.support_open_ticket(text, text, text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.support_reply_ticket(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.support_update_ticket(uuid, text, text, text, boolean) TO authenticated;

COMMENT ON TABLE public.support_tickets IS
  'PLB-49: chamados abertos pela Central de Ajuda. Protocolo SUP-AAAA-NNNNN gerado no trigger.';
COMMENT ON FUNCTION public.support_open_ticket(text, text, text, text, text, text) IS
  'PLB-49: abre chamado em nome do usuario da sessao; autor nunca vem do cliente.';