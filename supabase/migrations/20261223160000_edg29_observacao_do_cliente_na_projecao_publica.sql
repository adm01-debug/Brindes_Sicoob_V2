-- EDG-29 — a observação que o cliente escreve ao aprovar/recusar sumia para ele
-- mesmo, e o card não mostrava com quem falar.
--
-- O formulário já envia `notes` (QuoteSignaturePad -> edge `quote-approval`),
-- a edge já grava em `quote_approval_tokens.response_notes` e em
-- `quotes.client_response_notes`, e o card já tem os blocos ResponseBlock e
-- SellerContactBlock prontos para exibir `response_notes` e `seller`. Faltava
-- só esta projeção: `get_public_quote_approval` não devolvia nenhum dos dois,
-- então o cliente recusava sem ver o que escreveu e sem saber a quem ligar.
--
-- `response_notes` só é exposto depois de respondido (t.response não nulo);
-- antes disso não há observação do cliente para mostrar.

CREATE OR REPLACE FUNCTION public.get_public_quote_approval(_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_token_id uuid;
  v_payload jsonb;
BEGIN
  SELECT t.id, jsonb_build_object(
    'quote_number', q.quote_number,
    'client_name', q.client_name,
    'total', q.total,
    'valid_until', q.valid_until,
    'status', t.status,
    'response', t.response,
    'responded_at', t.responded_at,
    'expires_at', t.expires_at,
    'subtotal', to_jsonb(q)->'subtotal',
    'discount_amount', to_jsonb(q)->'discount_amount',
    'shipping_cost', to_jsonb(q)->'shipping_cost',
    'payment_terms', to_jsonb(q)->'payment_terms',
    'delivery_time', to_jsonb(q)->'delivery_time',
    'notes', to_jsonb(q)->'notes',
    -- EDG-29: a observação do cliente volta para ele junto com a resposta.
    'response_notes', CASE WHEN t.response IS NOT NULL THEN t.response_notes END,
    -- EDG-29: contato do vendedor para o cliente falar direto com quem montou
    -- a proposta. Nunca expõe id nem dados de perfil excluído.
    'seller', (
      SELECT jsonb_build_object(
        'name', p.full_name,
        'email', p.email,
        'phone', p.phone
      )
      FROM public.profiles p
      WHERE p.user_id = q.seller_id
        AND p.deleted_at IS NULL
      LIMIT 1
    ),
    'items', public.quote_approval_content_snapshot(q.id)->'items'
  ) INTO v_token_id, v_payload
  FROM public.quote_approval_tokens t
  JOIN public.quotes q ON q.id::text=t.quote_id AND q.seller_id=t.seller_id
  WHERE t.token=_token AND t.status IN ('active','responded')
    AND (t.expires_at IS NULL OR t.expires_at>statement_timestamp())
    AND q.deleted_at IS NULL AND q.is_latest_version
    AND (q.valid_until IS NULL OR q.valid_until::date>=CURRENT_DATE)
  ORDER BY t.created_at DESC, t.id
  LIMIT 1
  FOR UPDATE OF t;

  IF v_token_id IS NULL THEN
    RETURN NULL;
  END IF;

  UPDATE public.quote_approval_tokens
  SET viewed_at = COALESCE(viewed_at, clock_timestamp())
  WHERE id = v_token_id;

  RETURN v_payload;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_public_quote_approval(text) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_quote_approval(text) TO service_role;
