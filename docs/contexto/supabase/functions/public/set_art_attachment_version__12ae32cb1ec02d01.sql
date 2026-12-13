CREATE OR REPLACE FUNCTION public.set_art_attachment_version()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.quote_item_id IS NOT NULL THEN
    SELECT COALESCE(MAX(version_number), 0) + 1
      INTO NEW.version_number
      FROM public.art_file_attachments
      WHERE quote_item_id = NEW.quote_item_id;
    NEW.status := 'pending_review';
    NEW.reviewed_by := NULL;
    NEW.reviewer_notes := NULL;
    NEW.reviewed_at := NULL;
  END IF;
  RETURN NEW;
END;
$function$
