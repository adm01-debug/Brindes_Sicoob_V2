CREATE OR REPLACE FUNCTION public.set_component_media_cover(p_component_id text, p_media_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
BEGIN
  IF p_component_id IS NULL OR p_media_id IS NULL THEN
    RAISE EXCEPTION 'componente e midia sao obrigatorios' USING ERRCODE = '22023';
  END IF;

  -- A ordem importa: o índice único parcial é verificado linha a linha.
  UPDATE public.component_media
     SET is_cover = false
   WHERE component_id = p_component_id
     AND is_cover IS TRUE
     AND id <> p_media_id;

  UPDATE public.component_media
     SET is_cover = true
   WHERE id = p_media_id
     AND component_id = p_component_id
     AND media_type = 'image';

  -- Sem permissão (RLS), midia de outro componente ou vídeo: nada foi alterado,
  -- e a exceção desfaz também a troca anterior.
  IF NOT FOUND THEN
    RAISE EXCEPTION 'midia de imagem nao encontrada neste componente'
      USING ERRCODE = 'P0002';
  END IF;
END;
$function$
