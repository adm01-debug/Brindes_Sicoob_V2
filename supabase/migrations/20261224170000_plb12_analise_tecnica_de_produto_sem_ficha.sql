-- PLB-12: quando o catalogo nao tem ficha suficiente (dimensao, material ou
-- capacidade ausente), o cooperado nao conseguia nem comprar com seguranca nem
-- pedir avaliacao: sobrava comprar no escuro ou desistir. Aqui a solicitacao de
-- analise tecnica vira um chamado de verdade, com protocolo e responsavel,
-- reaproveitando o canal de suporte da PLB-49 em vez de abrir outra tabela.
--
-- A categoria `analise_tecnica` e a unica mudanca de schema: o protocolo, a
-- trilha de eventos, a RLS e as funcoes ja existem desde a PLB-49.

ALTER TABLE public.support_tickets
  DROP CONSTRAINT IF EXISTS support_tickets_categoria_check;

ALTER TABLE public.support_tickets
  ADD CONSTRAINT support_tickets_categoria_check
  CHECK (categoria IN (
    'quantidade', 'arte', 'verba', 'entrega', 'acesso', 'orcamento',
    'analise_tecnica', 'outro'
  ));

COMMENT ON COLUMN public.support_tickets.categoria IS
  'PLB-49 + PLB-12: assunto do chamado. analise_tecnica e a solicitacao de avaliacao de produto sem ficha suficiente.';

-- Abertura da analise: reaproveita support_open_ticket, mas amarra a
-- referencia ao produto e garante que o pedido faz sentido (produto citado).
CREATE OR REPLACE FUNCTION public.support_request_technical_analysis(
  p_product_id text,
  p_product_name text,
  p_pecas_faltantes text[],
  p_observacao text DEFAULT NULL
)
RETURNS public.support_tickets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_row public.support_tickets%ROWTYPE;
  v_faltantes text;
  v_descricao text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '28000', MESSAGE = 'Sessao obrigatoria para pedir analise tecnica.';
  END IF;
  IF btrim(COALESCE(p_product_id, '')) = '' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Produto obrigatorio.';
  END IF;

  SELECT COALESCE(string_agg(DISTINCT btrim(item), ', '), 'ficha completa')
    INTO v_faltantes
  FROM unnest(COALESCE(p_pecas_faltantes, ARRAY[]::text[])) AS item
  WHERE btrim(item) <> '';

  v_descricao := 'Solicitacao de analise tecnica do produto ' ||
    COALESCE(NULLIF(btrim(p_product_name), ''), p_product_id) ||
    '. Dados ausentes na ficha: ' || v_faltantes || '.' ||
    CASE
      WHEN btrim(COALESCE(p_observacao, '')) = '' THEN ''
      ELSE ' Observacao do cooperado: ' || btrim(p_observacao)
    END;

  INSERT INTO public.support_tickets (
    assunto, categoria, prioridade, descricao, pagina, referencia, aberto_por, aberto_por_email
  ) VALUES (
    'Analise tecnica: ' || COALESCE(NULLIF(btrim(p_product_name), ''), p_product_id),
    'analise_tecnica',
    'normal',
    v_descricao,
    '/produto/' || p_product_id,
    p_product_id,
    auth.uid(),
    (SELECT email FROM auth.users WHERE id = auth.uid())
  )
  RETURNING * INTO v_row;

  INSERT INTO public.support_ticket_events (ticket_id, from_status, to_status, note, actor_id)
  VALUES (
    v_row.id, NULL, 'aberto',
    'Analise tecnica solicitada pelo cooperado. Pecas faltantes: ' || v_faltantes || '.',
    auth.uid()
  );

  RETURN v_row;
END;
$function$;

REVOKE ALL ON FUNCTION public.support_request_technical_analysis(text, text, text[], text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.support_request_technical_analysis(text, text, text[], text) TO authenticated;

COMMENT ON FUNCTION public.support_request_technical_analysis(text, text, text[], text) IS
  'PLB-12: abre chamado de analise tecnica para produto com ficha incompleta; autor vem da sessao.';
