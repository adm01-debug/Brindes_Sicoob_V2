-- SIC-080 (correção da 20261223235500) — a herança da arte aprovada não funcionava.
--
-- Medido nas definições de produção:
--   * `trg_art_attachment_version` (BEFORE INSERT) força `pending_review` e apaga
--     o revisor em toda arte com item: a cópia "aprovada" nascia pendente.
--   * a comparação usava a linha inteira de `quote_item_personalizations`
--     (custos, notes, catalog_checked_at...), mas `spec_snapshot` guarda só os
--     7 campos de `quoteItemArtVersionService.ts`: toda especificação "mudava".
--
-- Correção:
--   1. A cópia é inserida e só depois marcada `approved` por UPDATE. O gatilho
--      fica como está: nenhum INSERT passa a aceitar status vindo de fora.
--   2. Compara só o que define a gravação. `technique_name` é rótulo. `area_cm2`
--      conta apenas quando a versão aprovada não tem largura e altura (a recompra
--      não grava área). Mais de uma gravação no item, ou gravação de um lado só,
--      não herda.
--   3. A origem é o item na mesma posição (a recompra numera de 0), com o mesmo
--      produto e variante. Item que já tem arte não recebe segunda cópia.
--      Vale a versão MAIS NOVA do item de origem: se ela não está aprovada (arte
--      em troca, recusada ou em revisão), nada é herdado.
--      A cópia congela a gravação revalidada do item novo (mesmos 7 campos do
--      front); sem isso o painel avisaria "especificação mudou" por área e nome
--      da técnica, que a recompra não repete. A origem guarda o que foi aprovado.
--   4. `authenticated`/`anon` perdem UPDATE na tabela: a policy de dono deixava
--      gravar `status = 'approved'` (ou trocar o arquivo já aprovado) direto, e
--      a herança propagaria isso. O front só faz SELECT, INSERT e DELETE; a
--      revisão segue por `review_art_attachment` (SECURITY DEFINER).
--
-- Down: recriar a função da 20261223235500 e
--   GRANT UPDATE ON public.art_file_attachments TO anon, authenticated;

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
  v_source_quote_id uuid;
  v_source_item_id uuid;
  v_approved public.art_file_attachments%ROWTYPE;
  v_approved_spec jsonb;
  v_current_spec jsonb := p_current_spec;
  v_new_spec jsonb;
  v_spec_count integer;
  v_fields text[] := ARRAY['technique_id', 'colors_count', 'positions_count', 'width_cm', 'height_cm'];
  v_new_id uuid;
BEGIN
  IF EXISTS (SELECT 1 FROM public.art_file_attachments a WHERE a.quote_item_id = p_quote_item_id) THEN
    RETURN NULL;
  END IF;

  SELECT q.reorder_source_quote_id INTO v_source_quote_id
    FROM public.quotes q WHERE q.id = p_quote_id;
  IF v_source_quote_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT origem.id INTO v_source_item_id
    FROM (
      SELECT qi.id, qi.product_id, qi.source_variant_id,
             row_number() OVER (ORDER BY qi.sort_order) - 1 AS posicao,
             count(*) OVER (PARTITION BY qi.sort_order) AS empatados
        FROM public.quote_items qi
       WHERE qi.quote_id = v_source_quote_id
    ) origem
    JOIN public.quote_items novo
      ON novo.id = p_quote_item_id
     AND novo.quote_id = p_quote_id
     AND novo.sort_order = origem.posicao
     AND novo.product_id IS NOT DISTINCT FROM origem.product_id
     AND NULLIF(novo.source_variant_id, '') IS NOT DISTINCT FROM NULLIF(origem.source_variant_id, '')
   WHERE origem.empatados = 1;
  IF v_source_item_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_approved
    FROM public.art_file_attachments a
   WHERE a.quote_item_id = v_source_item_id
   ORDER BY a.version_number DESC, a.created_at DESC
   LIMIT 1;
  IF v_approved.status IS DISTINCT FROM 'approved' THEN
    RETURN NULL;
  END IF;
  v_new_spec := v_approved.spec_snapshot;
  v_approved_spec := NULLIF(v_approved.spec_snapshot, 'null'::jsonb);

  -- Sem especificação informada, vale a gravação realmente salva no item novo.
  IF v_current_spec IS NULL THEN
    SELECT count(*), jsonb_agg(to_jsonb(qip)) -> 0
      INTO v_spec_count, v_current_spec
      FROM public.quote_item_personalizations qip
     WHERE qip.quote_item_id = p_quote_item_id;
    IF v_spec_count > 1 THEN
      RETURN NULL;
    END IF;
    IF v_spec_count = 1 THEN
      SELECT jsonb_object_agg(campo, v_current_spec -> campo) INTO v_new_spec
        FROM unnest(v_fields || ARRAY['technique_name', 'area_cm2']) AS campo;
    END IF;
  END IF;
  IF (v_approved_spec IS NULL) <> (v_current_spec IS NULL) THEN
    RETURN NULL;
  END IF;

  IF v_approved_spec ->> 'width_cm' IS NULL OR v_approved_spec ->> 'height_cm' IS NULL THEN
    v_fields := v_fields || 'area_cm2'::text;
  END IF;
  IF EXISTS (
    SELECT 1 FROM unnest(v_fields) AS campo
     WHERE COALESCE(NULLIF(v_approved_spec -> campo, 'null'::jsonb),
                    CASE campo WHEN 'positions_count' THEN '1'::jsonb END)
           IS DISTINCT FROM
           COALESCE(NULLIF(v_current_spec -> campo, 'null'::jsonb),
                    CASE campo WHEN 'positions_count' THEN '1'::jsonb END)
  ) THEN
    RETURN NULL;
  END IF;

  -- Mesmo arquivo, em linha nova: a origem fica imutável.
  INSERT INTO public.art_file_attachments (
    user_id, mockup_id, quote_id, quote_item_id, file_url, file_path,
    original_name, mime_type, file_size_bytes, file_extension, notes, spec_snapshot
  ) VALUES (
    v_approved.user_id, v_approved.mockup_id, p_quote_id, p_quote_item_id,
    v_approved.file_url, v_approved.file_path, v_approved.original_name,
    v_approved.mime_type, v_approved.file_size_bytes, v_approved.file_extension,
    format('SIC-080: arte aprovada da versão %s do orçamento de origem, herdada na recompra após revalidação da especificação.',
           v_approved.version_number),
    v_new_spec
  ) RETURNING id INTO v_new_id;

  -- A aprovação é a de quem aprovou a origem.
  UPDATE public.art_file_attachments
     SET status = 'approved',
         reviewed_by = v_approved.reviewed_by,
         reviewer_notes = v_approved.reviewer_notes,
         reviewed_at = v_approved.reviewed_at
   WHERE id = v_new_id;

  RETURN v_new_id;
END;
$$;

REVOKE UPDATE ON public.art_file_attachments FROM anon, authenticated;
