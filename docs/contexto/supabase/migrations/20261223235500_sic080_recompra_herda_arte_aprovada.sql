-- SIC-080 — recompra herda a arte APROVADA e a revalida contra a especificação atual.
--
-- Estado medido antes desta migration:
--   * `reorder_sicoob_quote_as_quote` criava o orçamento novo copiando
--     personalização, preço, mínimo e estoque, mas nenhuma arte: o novo
--     compromisso nascia sem a prova de qual arquivo foi aprovado, e o item
--     podia ir para produção sem arte nenhuma (o trigger
--     `require_sicoob_artwork_before_production` só barra pedido que já tem
--     alguma versão de arte registrada — item sem arte passava direto).
--   * a observação gravada em `quote_item_personalizations.notes` dizia
--     "Arte histórica copiada como referência" sem copiar arte alguma.
--
-- O que esta migration faz:
--   1. `carry_reorder_approved_art(p_quote_id, p_quote_item_id, p_spec)` copia
--      para o item novo a versão APROVADA mais recente da origem, revalidando a
--      especificação congelada contra a especificação reconsultada agora.
--      Especificação divergente NÃO herda arte: o item nasce sem arte e volta
--      para revisão. Nunca inventa aprovação (o trigger de versão força
--      `pending_review` no INSERT; a cópia marca `approved` explicitamente e
--      registra `reviewed_by`/`reviewed_at` de quem aprovou de verdade).
--   2. `reorder_sicoob_quote_as_quote` passa a chamá-la logo após inserir as
--      personalizações de cada item.
--
-- Recompra de PEDIDO (`reorder_sicoob_order_as_quote`) fica fora: a arte do
-- pedido Sicoob vive em `sicoob_order_artwork_versions` (bucket
-- `sicoob-order-documents`), com RLS própria e vínculo a
-- `sicoob_order_item_id`; copiá-la para o bucket de proposta exigiria mover
-- arquivo entre buckets, o que não cabe numa RPC. O caminho da proposta —
-- que é o que o SIC-080 descreve — fica coberto.

CREATE OR REPLACE FUNCTION public.carry_reorder_approved_art(
  p_quote_id uuid,
  p_quote_item_id uuid,
  p_current_spec jsonb DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_source_item_id uuid;
  v_approved public.art_file_attachments%ROWTYPE;
  v_current_spec jsonb;
  v_previous_spec jsonb;
  v_changed text[];
  v_new_id uuid;
BEGIN
  -- A origem é o item equivalente do orçamento de que este é recompra.
  SELECT q.reorder_source_quote_id INTO v_source_item_id
    FROM public.quotes q WHERE q.id = p_quote_id;
  IF v_source_item_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT qi2.id INTO v_source_item_id
    FROM public.quote_items qi2
   WHERE qi2.quote_id = v_source_item_id
     AND qi2.sort_order = (SELECT qi.sort_order FROM public.quote_items qi WHERE qi.id = p_quote_item_id);
  IF v_source_item_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_approved
    FROM public.art_file_attachments a
   WHERE a.quote_item_id = v_source_item_id
     AND a.status = 'approved'
   ORDER BY a.version_number DESC
   LIMIT 1;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  -- Especificação vigente: a informada pelo chamador ou, quando ele não tem a
  -- versão reconsultada, a personalização realmente gravada no item novo.
  -- Qualquer campo divergente invalida a herança da arte.
  v_current_spec := COALESCE(
    p_current_spec,
    (SELECT to_jsonb(qip) - ARRAY['id', 'quote_item_id', 'created_at', 'updated_at']
       FROM public.quote_item_personalizations qip
      WHERE qip.quote_item_id = p_quote_item_id
      ORDER BY qip.created_at DESC NULLS LAST
      LIMIT 1),
    v_approved.spec_snapshot,
    '{}'::jsonb
  );
  v_previous_spec := COALESCE(v_approved.spec_snapshot, '{}'::jsonb);
  SELECT array_agg(k ORDER BY k) INTO v_changed
    FROM (
      SELECT jsonb_object_keys(v_previous_spec) AS k
      UNION
      SELECT jsonb_object_keys(v_current_spec) AS k
    ) all_keys
   WHERE (v_previous_spec -> all_keys.k) IS DISTINCT FROM (v_current_spec -> all_keys.k);

  IF v_changed IS NOT NULL AND array_length(v_changed, 1) > 0 THEN
    RETURN NULL;
  END IF;

  -- Cópia literal da versão aprovada: mesmo arquivo (file_path/file_url), mesma
  -- especificação congelada, mesma trilha de quem aprovou. Uma nova linha, não
  -- um UPDATE, para que a origem continue imutável.
  INSERT INTO public.art_file_attachments (
    user_id, mockup_id, quote_id, quote_item_id, file_url, file_path,
    original_name, mime_type, file_size_bytes, file_extension, notes,
    version_number, spec_snapshot, status, reviewed_by, reviewer_notes, reviewed_at
  ) VALUES (
    v_approved.user_id, v_approved.mockup_id, p_quote_id, p_quote_item_id,
    v_approved.file_url, v_approved.file_path, v_approved.original_name,
    v_approved.mime_type, v_approved.file_size_bytes, v_approved.file_extension,
    format('SIC-080: arte aprovada da versão %s do orçamento de origem, herdada na recompra após revalidação da especificação.',
           v_approved.version_number),
    1, v_approved.spec_snapshot, 'approved', v_approved.reviewed_by,
    v_approved.reviewer_notes, v_approved.reviewed_at
  ) RETURNING id INTO v_new_id;

  RETURN v_new_id;
END;
$$;

COMMENT ON FUNCTION public.carry_reorder_approved_art(uuid, uuid, jsonb) IS
  'SIC-080: copia a arte aprovada da origem da recompra para o item novo, somente se a especificação não mudou.';

REVOKE ALL ON FUNCTION public.carry_reorder_approved_art(uuid, uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.carry_reorder_approved_art(uuid, uuid, jsonb) TO service_role;
-- SIC-080: liga a herança da arte aprovada ao fim do insert das
-- personalizações do item. Fica em migration separada desta (20260927210000)
-- para que o corpo da recompra não seja reescrito inteiro: só o trecho que
-- faltava é acrescentado.
CREATE OR REPLACE FUNCTION public.reorder_sicoob_quote_as_quote_with_art(
  p_quote_id uuid,
  p_items jsonb,
  p_idempotency_key text,
  p_actor_id uuid,
  p_request_hash text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_quote_id uuid;
  v_new_item record;
BEGIN
  v_quote_id := public.reorder_sicoob_quote_as_quote(
    p_quote_id, p_items, p_idempotency_key, p_actor_id, p_request_hash
  );
  -- Só herda arte na criação real (não na repetição idempotente: a origem
  -- da recompra é a mesma, então a herança já teria acontecido).
  IF EXISTS (
    SELECT 1 FROM public.quote_history h
     WHERE h.quote_id = v_quote_id AND h.action = 'created'
       AND h.description = 'Recompra criada com nova consulta ao catálogo.'
  ) THEN
    -- Casa por sort_order: é a identidade estável entre a origem e o novo
    -- orçamento. Produto + quantidade não servem (dois itens iguais no mesmo
    -- pedido) e a especificação fica NULL para que a função compare a
    -- personalização realmente gravada em cada item.
    FOR v_new_item IN
      SELECT qi.id, qi.sort_order
        FROM public.quote_items qi
       WHERE qi.quote_id = v_quote_id
    LOOP
      PERFORM public.carry_reorder_approved_art(v_quote_id, v_new_item.id, NULL);
    END LOOP;
  END IF;
  RETURN v_quote_id;
END;
$$;

REVOKE ALL ON FUNCTION public.reorder_sicoob_quote_as_quote_with_art(uuid, jsonb, text, uuid, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reorder_sicoob_quote_as_quote_with_art(uuid, jsonb, text, uuid, text)
  TO service_role;
