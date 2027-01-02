CREATE OR REPLACE FUNCTION public.get_public_quote_approval(_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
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
    'payment_terms', to_jsonb(q)->'payment_terms',
    'delivery_time', to_jsonb(q)->'delivery_time',
    'shipping_cost', to_jsonb(q)->'shipping_cost',
    'notes', to_jsonb(q)->'notes',
    'items', public.quote_approval_public_items(q.id),
    -- EDG-29: a observacao registrada pelo cliente precisa voltar na leitura,
    -- senao ele responde e, ao reabrir o link, nao ve o motivo que escreveu.
    'response_notes', t.response_notes,
    -- EDG-29: contato comercial de quem montou o orcamento (vendedor da PA).
    'seller', CASE WHEN p.user_id IS NULL THEN NULL ELSE
      jsonb_build_object('name', COALESCE(p.full_name, p.email), 'email', p.email, 'phone', p.phone)
    END
  ) INTO v_token_id, v_payload
  FROM public.quote_approval_tokens t
  JOIN public.quotes q ON q.id::text = t.quote_id AND q.seller_id = t.seller_id
  LEFT JOIN public.profiles p ON p.user_id = q.seller_id
  WHERE t.token = _token AND t.status IN ('active', 'responded')
    AND (t.expires_at IS NULL OR t.expires_at > statement_timestamp())
    AND q.deleted_at IS NULL AND q.is_latest_version
    AND (q.valid_until IS NULL OR q.valid_until::date >= (now() AT TIME ZONE 'America/Sao_Paulo')::date)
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
$function$
