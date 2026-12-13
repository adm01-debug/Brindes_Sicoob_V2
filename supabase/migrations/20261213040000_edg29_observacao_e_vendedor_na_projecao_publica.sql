-- EDG-29: aprovacao publica devolve a observacao do cliente e o contato do vendedor.
--
-- Causa medida em 13/12/2026: `submit_signed_quote_response` passou a gravar
-- `quote_approval_tokens.response_notes` (a observacao que o cliente escreve ao
-- aprovar/recusar), mas a projecao publica `get_public_quote_approval` nao devolvia
-- esse campo - o cliente respondia com o motivo e, ao reabrir o link, nao via o que
-- escreveu. A mesma projecao tambem nao devolvia o vendedor, e a edge
-- `quote-approval` respondia `seller: null` fixo (supabase/functions/quote-approval/
-- index.ts, acao `get_data`).
--
-- A funcao e recriada a partir da definicao vigente em producao; o diff sao apenas
-- dois pontos: o LEFT JOIN em public.profiles e os campos `response_notes` e
-- `seller` no jsonb. Assinatura, SECURITY DEFINER, search_path, marcacao de
-- visualizacao e `FOR UPDATE OF t` permanecem identicos. Idempotente
-- (CREATE OR REPLACE preserva owner, ACL e grants).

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
    AND (q.valid_until IS NULL OR q.valid_until::date >= CURRENT_DATE)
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
;

COMMENT ON FUNCTION public.get_public_quote_approval(text) IS
  'Projecao publica do orcamento para o link de aprovacao: sem custos, margens, documentos ou dados internos. EDG-29: inclui a observacao registrada pelo cliente e o contato comercial do vendedor.';
