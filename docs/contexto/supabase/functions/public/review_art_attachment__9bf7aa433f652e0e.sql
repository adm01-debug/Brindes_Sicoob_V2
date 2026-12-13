CREATE OR REPLACE FUNCTION public.review_art_attachment(p_attachment_id uuid, p_status text, p_notes text DEFAULT NULL::text)
 RETURNS art_file_attachments
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_row public.art_file_attachments;
  v_allowed boolean;
BEGIN
  IF p_status NOT IN ('approved', 'rejected', 'revision_requested') THEN
    RAISE EXCEPTION 'status de revisão inválido: %', p_status USING ERRCODE = '22023';
  END IF;

  SELECT a.* INTO v_row FROM public.art_file_attachments a WHERE a.id = p_attachment_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'arte % não encontrada', p_attachment_id USING ERRCODE = 'P0002';
  END IF;

  IF v_row.quote_item_id IS NULL THEN
    RAISE EXCEPTION 'esta arte não está vinculada a um item de proposta' USING ERRCODE = '22023';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.quote_items qi
    JOIN public.quotes q ON q.id = qi.quote_id
    WHERE qi.id = v_row.quote_item_id
      AND (q.seller_id = auth.uid() OR public.can_manage_quotes(auth.uid()))
  ) INTO v_allowed;

  IF NOT COALESCE(v_allowed, false) THEN
    RAISE EXCEPTION 'sem permissão para revisar esta arte' USING ERRCODE = '42501';
  END IF;

  UPDATE public.art_file_attachments
    SET status = p_status,
        reviewed_by = auth.uid(),
        reviewer_notes = p_notes,
        reviewed_at = now(),
        updated_at = now()
    WHERE id = p_attachment_id
    RETURNING * INTO v_row;

  RETURN v_row;
END;
$function$
