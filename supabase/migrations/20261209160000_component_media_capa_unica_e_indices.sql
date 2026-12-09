-- Órfã `component_media`: a tabela e o bucket privado `component-media` existem desde
-- 25/03/2026, medido em 09/12/2026 com 0 linhas, 0 objetos e nenhum leitor, porque a
-- tela de mídia do componente de kit chamava a tabela inexistente `kit_component_media`
-- via external-db-bridge. O front passa a usar esta tabela e o bucket diretamente
-- (src/components/admin/products/kit-components/api.ts).
--
-- Esta migration só endurece o que o front agora depende:
--   1. no máximo 1 capa por componente (índice único parcial) e capa só de imagem;
--   2. url não vazia;
--   3. índice de listagem (component_id, sort_order) e updated_at automático;
--   4. grants explícitos (anon sem acesso; autenticado limitado às 4 operações DML,
--      sempre sob RLS);
--   5. RPC set_component_media_cover: troca a capa de forma atômica, sob RLS do chamador
--      (SECURITY INVOKER), sem deixar duas capas nem componente sem capa em caso de erro.
--
-- As policies `sicoob_merged_*` da tabela (escrita = is_admin, leitura = authenticated)
-- ficam como estão: o contrato do aplicador exige o piso de policies consolidadas.

ALTER TABLE public.component_media ENABLE ROW LEVEL SECURITY;

DO $do$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.component_media'::regclass
      AND conname = 'component_media_url_nao_vazia'
  ) THEN
    ALTER TABLE public.component_media
      ADD CONSTRAINT component_media_url_nao_vazia CHECK (btrim(url) <> '');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.component_media'::regclass
      AND conname = 'component_media_capa_so_imagem'
  ) THEN
    ALTER TABLE public.component_media
      ADD CONSTRAINT component_media_capa_so_imagem
      CHECK (is_cover IS NOT TRUE OR media_type = 'image');
  END IF;
END
$do$;

CREATE UNIQUE INDEX IF NOT EXISTS component_media_uma_capa_por_componente
  ON public.component_media (component_id)
  WHERE is_cover;

CREATE INDEX IF NOT EXISTS idx_component_media_componente_ordem
  ON public.component_media (component_id, sort_order, created_at);

DROP TRIGGER IF EXISTS trg_component_media_updated_at ON public.component_media;
CREATE TRIGGER trg_component_media_updated_at
  BEFORE UPDATE ON public.component_media
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

REVOKE ALL ON TABLE public.component_media FROM PUBLIC;
REVOKE ALL ON TABLE public.component_media FROM anon;
REVOKE ALL ON TABLE public.component_media FROM authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.component_media TO authenticated;
GRANT ALL ON TABLE public.component_media TO service_role;

CREATE OR REPLACE FUNCTION public.set_component_media_cover(
  p_component_id text,
  p_media_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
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
$function$;

COMMENT ON FUNCTION public.set_component_media_cover(text, uuid) IS
  'Define a capa de um componente de kit de forma atômica (1 capa por componente, só imagem). SECURITY INVOKER: respeita a RLS de component_media (escrita = is_admin).';

REVOKE ALL ON FUNCTION public.set_component_media_cover(text, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_component_media_cover(text, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.set_component_media_cover(text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_component_media_cover(text, uuid) TO service_role;
