-- EXT-AUD10-06: qualquer usuario logado gravava em `personalization-images` em
-- qualquer caminho, inclusive na pasta `verified/` que carrega a semantica de
-- "passou pelo scanner", e com qualquer tipo de arquivo.
--
-- Medido em producao (`cfmzkthhgliqelozlmwu`) em 18/12/2026:
--
--   bucket personalization-images: public = false, file_size_limit = 5 MiB,
--   allowed_mime_types = null, 0 objetos (nenhum dado a migrar).
--
--   policies INSERT em storage.objects para o bucket (permissivas, somam por OR):
--     "Authenticated users can upload personalization images"
--        CHECK bucket_id = 'personalization-images'            <- qualquer caminho/tipo
--     "Users can upload own personalization images"
--        CHECK bucket_id = 'personalization-images' AND split_part(name,'/',1) = auth.uid()
--
-- A policy aberta anulava a restrita: o OR aceitava qualquer upload.
--
-- O app grava em pastas multinivel (`products`, `products/<id>`, `groups/<id>`),
-- entao a pasta nao identifica o dono - o dono vem de `owner`, que a API de
-- storage preenche com auth.uid() no INSERT (mesmo criterio ja aplicado neste
-- bucket pela migration 20260314172451). A pasta `verified/` fica reservada ao
-- service_role: a edge `secure-upload` grava ali com service client, que nao
-- passa por RLS.

DROP POLICY IF EXISTS "Authenticated users can upload personalization images" ON storage.objects;
DROP POLICY IF EXISTS "Users can upload own personalization images" ON storage.objects;

CREATE POLICY "Users can upload own personalization images" ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'personalization-images'
    AND owner = (SELECT auth.uid())
    AND (storage.foldername(name))[1] IS NOT NULL
    AND (storage.foldername(name))[1] <> 'verified'
    AND storage.extension(name) IN (
      'jpg', 'jpeg', 'png', 'webp', 'gif', 'avif', 'heic', 'bmp'
    )
  );

-- Assercao: o lote roda numa transacao so; residuo aberto aborta a aplicacao.
DO $sicoob_upload_assert$
DECLARE
  v_abertas int;
  v_policy text;
BEGIN
  SELECT count(*) INTO v_abertas
    FROM pg_policies
   WHERE schemaname = 'storage' AND tablename = 'objects'
     AND cmd = 'INSERT'
     AND policyname = 'Authenticated users can upload personalization images';
  IF v_abertas > 0 THEN
    RAISE EXCEPTION 'a policy de upload sem restricao continua existindo';
  END IF;

  SELECT coalesce(with_check, '') INTO v_policy
    FROM pg_policies
   WHERE schemaname = 'storage' AND tablename = 'objects'
     AND cmd = 'INSERT'
     AND policyname = 'Users can upload own personalization images';

  IF v_policy = '' THEN
    RAISE EXCEPTION 'a policy de upload restrita nao foi criada';
  END IF;
  IF v_policy NOT ILIKE '%verified%' THEN
    RAISE EXCEPTION 'a policy restrita nao bloqueia a pasta verified: %', v_policy;
  END IF;
  IF v_policy NOT ILIKE '%owner%' THEN
    RAISE EXCEPTION 'a policy restrita nao exige dono: %', v_policy;
  END IF;
END $sicoob_upload_assert$;

COMMENT ON POLICY "Users can upload own personalization images" ON storage.objects IS
  'Upload de imagem do dono em pasta funcional; verified/ e arquivos nao-imagem ficam fora (EXT-AUD10-06).';

-- =====================================================
-- Down (reversao)
-- =====================================================
-- Para voltar ao estado anterior a esta migration:
--
--   DROP POLICY IF EXISTS "Users can upload own personalization images" ON storage.objects;
--   CREATE POLICY "Users can upload own personalization images" ON storage.objects
--     FOR INSERT TO authenticated
--     WITH CHECK (bucket_id = 'personalization-images'
--                 AND split_part(name, '/', 1) = (SELECT auth.uid())::text);
--   CREATE POLICY "Authenticated users can upload personalization images" ON storage.objects
--     FOR INSERT TO authenticated
--     WITH CHECK (bucket_id = 'personalization-images');
