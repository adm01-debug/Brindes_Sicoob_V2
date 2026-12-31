-- PLB-49 / PLB-12: chamados da Central de Ajuda.
--
-- Os servicos `src/services/supportTicketsService.ts` e
-- `src/services/useSupportTickets.ts` ja existiam no ramo, com a UI
-- (`SupportTicketPanel`) e o pedido de analise tecnica de produto (PLB-12),
-- mas sem nenhuma migration: `support_tickets`, `support_ticket_events`,
-- `support_open_ticket`, `support_reply_ticket` e
-- `support_request_technical_analysis` nao existiam nem no repositorio nem em
-- producao (medido em cfmzkthhgliqelozlmwu, 31/12/2026). O
-- `check-runtime-refs` reprovava a entrega por isso.
--
-- Regras que valem aqui:
--   * o autor do chamado e sempre a sessao (`auth.uid()`), nunca o corpo da
--     chamada -- o servico nao manda `aberto_por`;
--   * o cooperado ve os proprios chamados; supervisao (admin, gerente_pa,
--     comprador_singular) ve todos;
--   * toda mudanca de status vira linha em `support_ticket_events`, gravada
--     pela propria funcao (o cliente nao escreve direto);
--   * `support_request_technical_analysis` cria o chamado com categoria
--     `analise_tecnica` e guarda o produto e as pecas faltantes na referencia,
--     para a resposta ficar ligada ao catalogo.
--
-- Volta: supabase/volta/20261231235900_plb49_chamados_central_ajuda.volta.sql

BEGIN;

CREATE TABLE IF NOT EXISTS public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  protocol text UNIQUE,
  assunto text NOT NULL,
  categoria text NOT NULL DEFAULT 'outro',
  prioridade text NOT NULL DEFAULT 'normal',
  status text NOT NULL DEFAULT 'aberto',
  descricao text NOT NULL,
  pagina text,
  referencia text,
  aberto_por uuid,
  atendente_id uuid,
  resolvido_em timestamptz,
  solucao text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT support_tickets_categoria_check CHECK (
    categoria IN ('quantidade','arte','verba','entrega','acesso','orcamento','analise_tecnica','outro')
  ),
  CONSTRAINT support_tickets_prioridade_check CHECK (prioridade IN ('baixa','normal','alta')),
  CONSTRAINT support_tickets_status_check CHECK (
    status IN ('aberto','em_atendimento','aguardando_cooperado','resolvido','cancelado')
  )
);

CREATE TABLE IF NOT EXISTS public.support_ticket_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  from_status text,
  to_status text,
  note text,
  actor_id uuid,
  visivel_ao_cooperado boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS support_tickets_aberto_por_idx ON public.support_tickets (aberto_por, created_at DESC);
CREATE INDEX IF NOT EXISTS support_tickets_status_idx ON public.support_tickets (status, created_at DESC);
CREATE INDEX IF NOT EXISTS support_ticket_events_ticket_idx ON public.support_ticket_events (ticket_id, created_at);

CREATE OR REPLACE FUNCTION public.is_support_supervisor()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  SELECT EXISTS (
    SELECT 1
      FROM public.user_roles ur
     WHERE ur.user_id = (SELECT auth.uid())
       AND ur.role IN ('admin','gerente_pa','comprador_singular')
  );
$function$;

ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_ticket_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Chamados proprios ou supervisao" ON public.support_tickets;
CREATE POLICY "Chamados proprios ou supervisao" ON public.support_tickets
  FOR SELECT TO authenticated
  USING (aberto_por = (SELECT auth.uid()) OR public.is_support_supervisor());

DROP POLICY IF EXISTS "Eventos de chamado visivel" ON public.support_ticket_events;
CREATE POLICY "Eventos de chamado visivel" ON public.support_ticket_events
  FOR SELECT TO authenticated
  USING (
    public.is_support_supervisor()
    OR EXISTS (
      SELECT 1 FROM public.support_tickets t
       WHERE t.id = support_ticket_events.ticket_id
         AND t.aberto_por = (SELECT auth.uid())
    )
  );

-- Escrita so pelas funcoes SECURITY DEFINER abaixo: o cliente nao insere nem
-- altera linha direto, para que status, protocolo e historico fiquem coerentes.
REVOKE ALL ON public.support_tickets FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.support_ticket_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.support_tickets TO authenticated;
GRANT SELECT ON public.support_ticket_events TO authenticated;

-- Protocolo sequencial por dia, no padrao SAC-AAAAMMDD-0001.
CREATE OR REPLACE FUNCTION public.support_next_protocol()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_hoje text := to_char(now() AT TIME ZONE 'America/Sao_Paulo', 'YYYYMMDD');
  v_seq integer;
BEGIN
  SELECT count(*) + 1 INTO v_seq
    FROM public.support_tickets
   WHERE protocol LIKE 'SAC-' || v_hoje || '-%';
  RETURN 'SAC-' || v_hoje || '-' || lpad(v_seq::text, 4, '0');
END;
$function$;

-- Esta migration muda o retorno de duas funcoes que a 20261224120000 criou
-- com outra assinatura (`support_tickets` em vez de `jsonb`, e `reply` com 2
-- parametros em vez de 3). `CREATE OR REPLACE` recusa trocar tipo de retorno,
-- entao solta a versao antiga antes. Por assinatura: se nunca existiu, o DROP
-- nao faz nada e o CREATE segue normalmente.
DROP FUNCTION IF EXISTS public.support_open_ticket(text,text,text,text,text,text);
DROP FUNCTION IF EXISTS public.support_reply_ticket(uuid,text);
DROP FUNCTION IF EXISTS public.support_request_technical_analysis(text,text,text[],text);

CREATE OR REPLACE FUNCTION public.support_open_ticket(
  p_assunto text,
  p_categoria text,
  p_descricao text,
  p_pagina text DEFAULT NULL,
  p_referencia text DEFAULT NULL,
  p_prioridade text DEFAULT 'normal'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_id uuid;
  v_row public.support_tickets;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'E preciso estar autenticado para abrir um chamado.';
  END IF;
  IF coalesce(btrim(p_assunto), '') = '' OR char_length(p_assunto) > 160 THEN
    RAISE EXCEPTION 'Informe um assunto de ate 160 caracteres.';
  END IF;
  IF coalesce(btrim(p_descricao), '') = '' THEN
    RAISE EXCEPTION 'Descreva o problema.';
  END IF;
  IF p_categoria NOT IN ('quantidade','arte','verba','entrega','acesso','orcamento','analise_tecnica','outro') THEN
    RAISE EXCEPTION 'Categoria invalida: %.', p_categoria;
  END IF;
  IF coalesce(p_prioridade, 'normal') NOT IN ('baixa','normal','alta') THEN
    RAISE EXCEPTION 'Prioridade invalida: %.', p_prioridade;
  END IF;

  INSERT INTO public.support_tickets (
    protocol, assunto, categoria, prioridade, descricao, pagina, referencia, aberto_por
  ) VALUES (
    public.support_next_protocol(), btrim(p_assunto), p_categoria,
    coalesce(p_prioridade, 'normal'), btrim(p_descricao), p_pagina, p_referencia, v_uid
  )
  RETURNING id INTO v_id;

  INSERT INTO public.support_ticket_events (ticket_id, from_status, to_status, note, actor_id)
  VALUES (v_id, NULL, 'aberto', 'Chamado aberto.', v_uid);

  SELECT * INTO v_row FROM public.support_tickets WHERE id = v_id;
  RETURN to_jsonb(v_row);
END;
$function$;

CREATE OR REPLACE FUNCTION public.support_reply_ticket(
  p_ticket_id uuid,
  p_note text,
  p_new_status text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_t public.support_tickets;
  v_status text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'E preciso estar autenticado.';
  END IF;
  IF coalesce(btrim(p_note), '') = '' THEN
    RAISE EXCEPTION 'Escreva a resposta.';
  END IF;

  SELECT * INTO v_t FROM public.support_tickets WHERE id = p_ticket_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Chamado nao encontrado.';
  END IF;

  -- Cooperado responde o proprio chamado; supervisao responde qualquer um.
  IF v_t.aberto_por <> v_uid AND NOT public.is_support_supervisor() THEN
    RAISE EXCEPTION 'Sem permissao para responder este chamado.';
  END IF;
  IF v_t.status IN ('resolvido','cancelado') THEN
    RAISE EXCEPTION 'Chamado ja encerrado.';
  END IF;

  v_status := coalesce(p_new_status, v_t.status);
  IF v_status NOT IN ('aberto','em_atendimento','aguardando_cooperado','resolvido','cancelado') THEN
    RAISE EXCEPTION 'Status invalido: %.', v_status;
  END IF;

  INSERT INTO public.support_ticket_events (ticket_id, from_status, to_status, note, actor_id)
  VALUES (p_ticket_id, v_t.status, v_status, btrim(p_note), v_uid);

  UPDATE public.support_tickets
     SET status = v_status,
         atendente_id = CASE
           WHEN public.is_support_supervisor() THEN coalesce(atendente_id, v_uid)
           ELSE atendente_id
         END,
         resolvido_em = CASE WHEN v_status = 'resolvido' THEN now() ELSE resolvido_em END,
         solucao = CASE WHEN v_status = 'resolvido' THEN btrim(p_note) ELSE solucao END,
         updated_at = now()
   WHERE id = p_ticket_id
  RETURNING * INTO v_t;

  RETURN to_jsonb(v_t);
END;
$function$;

-- PLB-12: pedido de avaliacao de produto com ficha incompleta.
CREATE OR REPLACE FUNCTION public.support_request_technical_analysis(
  p_product_id text,
  p_product_name text,
  p_pecas_faltantes text[],
  p_observacao text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_pecas text := coalesce(array_to_string(p_pecas_faltantes, ', '), '');
  v_referencia text;
BEGIN
  IF coalesce(btrim(p_product_id), '') = '' THEN
    RAISE EXCEPTION 'Produto sem identificacao.';
  END IF;

  v_referencia := p_product_id
    || CASE WHEN v_pecas <> '' THEN ' | pecas: ' || v_pecas ELSE '' END;

  RETURN public.support_open_ticket(
    p_assunto := 'Analise tecnica: ' || coalesce(nullif(btrim(p_product_name), ''), p_product_id),
    p_categoria := 'analise_tecnica',
    p_descricao := coalesce(nullif(btrim(p_observacao), ''), 'Avaliar ficha do produto no catalogo.'),
    p_pagina := '/catalogo/produto/' || p_product_id,
    p_referencia := v_referencia,
    p_prioridade := 'normal'
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.is_support_supervisor() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.support_next_protocol() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.support_open_ticket(text,text,text,text,text,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.support_reply_ticket(uuid,text,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.support_request_technical_analysis(text,text,text[],text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.is_support_supervisor() TO authenticated;
GRANT EXECUTE ON FUNCTION public.support_open_ticket(text,text,text,text,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.support_reply_ticket(uuid,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.support_request_technical_analysis(text,text,text[],text) TO authenticated;

COMMIT;