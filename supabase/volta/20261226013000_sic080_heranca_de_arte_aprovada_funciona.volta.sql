-- Desfazer de 20261226013000_sic080_heranca_de_arte_aprovada_funciona.sql.
-- Copiado do rascunho do conferente; o rascunho devolveu o original (SIM).
\set ON_ERROR_STOP on
BEGIN;
-- RASCUNHO gerado por conferir-entrega.py a partir da estrutura real. Leia, complete o que estiver em FALTA e rode a conferencia de novo.
BEGIN;
CREATE OR REPLACE FUNCTION public.carry_reorder_approved_art(p_quote_id uuid, p_quote_item_id uuid, p_current_spec jsonb DEFAULT NULL::jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$;
GRANT UPDATE ON art_file_attachments TO anon;
GRANT UPDATE ON art_file_attachments TO authenticated;
COMMIT;
COMMIT;
