-- EDG-34: a `secure-upload` varre o que passa por ela, mas o storage aceitava gravacao
-- direta, sem scanner e sem linha em `file_scan_logs`.
--
-- Medido em producao (`cfmzkthhgliqelozlmwu`, SELECT read_only) em 26/12/2026:
--   - "Acesso de inserção para usuários autenticados em personaliza" (nome cortado em
--     63 bytes) so conferia o bucket: qualquer arquivo, inclusive em `verified/`. Somava
--     por OR com a policy restrita de 20261218180000, que removeu outro nome.
--   - `mockup-art-files`: duas policies de INSERT e uma de UPDATE so conferiam a pasta
--     do usuario; qualquer tipo de arquivo.
--   - UPDATE de `personalization-images` so conferia o dono: enviar `a.png` e renomear
--     para `verified/x.exe` contornava a regra do INSERT.
--   - `personalization-images-secondary`: INSERT livre e nenhum fluxo grava ali.
--   - os buckets acima tinham 0 objetos (nenhum dado a migrar).
--
-- O que segue gravando direto (so imagem raster, e o conteudo NAO e varrido):
--   galeria de produto e foto piloto em `personalization-images`; logo do mockup
--   (`<uid>/logos/`) e layout (`<uid>/mockup-layouts/`) em `mockup-art-files`.
-- `verified/` fica so para o service_role (edge `secure-upload`).
--
-- `storage.extension()` preserva a caixa: sem `lower()`, `FOTO.JPG` seria recusado.

-- 1. personalization-images
DROP POLICY IF EXISTS "Acesso de inserção para usuários autenticados em personalization-images" ON storage.objects;

DROP POLICY IF EXISTS "Users can upload own personalization images" ON storage.objects;
CREATE POLICY "Users can upload own personalization images" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'personalization-images'
    AND owner = (SELECT auth.uid())
    AND (storage.foldername(name))[1] IS NOT NULL
    AND (storage.foldername(name))[1] <> 'verified'
    AND lower(storage.extension(name)) IN (
      'jpg', 'jpeg', 'jfif', 'png', 'webp', 'gif', 'avif', 'heic', 'bmp'
    )
  );

DROP POLICY IF EXISTS "Authenticated users can update own personalization images" ON storage.objects;
CREATE POLICY "Authenticated users can update own personalization images" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'personalization-images' AND owner = (SELECT auth.uid()))
  WITH CHECK (
    bucket_id = 'personalization-images'
    AND owner = (SELECT auth.uid())
    AND (storage.foldername(name))[1] IS NOT NULL
    AND (storage.foldername(name))[1] <> 'verified'
    AND lower(storage.extension(name)) IN (
      'jpg', 'jpeg', 'jfif', 'png', 'webp', 'gif', 'avif', 'heic', 'bmp'
    )
  );

-- 2. mockup-art-files (arte vetorial/PDF so entra pela `secure-upload`)
DROP POLICY IF EXISTS "Users can upload their own art files" ON storage.objects;
DROP POLICY IF EXISTS "Users upload own art files to storage" ON storage.objects;
CREATE POLICY "Users upload own art files to storage" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'mockup-art-files'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND (storage.foldername(name))[2] IS DISTINCT FROM 'verified'
    AND lower(storage.extension(name)) IN ('jpg', 'jpeg', 'png', 'webp')
  );

DROP POLICY IF EXISTS "Users update own art files in storage" ON storage.objects;
CREATE POLICY "Users update own art files in storage" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'mockup-art-files'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  )
  WITH CHECK (
    bucket_id = 'mockup-art-files'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND (storage.foldername(name))[2] IS DISTINCT FROM 'verified'
    AND lower(storage.extension(name)) IN ('jpg', 'jpeg', 'png', 'webp')
  );

-- 3. bucket secundario: sem nenhum fluxo de escrita no produto
DROP POLICY IF EXISTS "Authenticated upload personalization secondary" ON storage.objects;

-- Assercao: se sobrar outra policy de escrita para estes buckets sem filtro de
-- extensao, o OR reabre o furo. O lote roda numa transacao so, entao aborta tudo.
DO $edg34_assert$
DECLARE
  v_sobra text;
BEGIN
  SELECT string_agg(policyname, ', ') INTO v_sobra
    FROM pg_policies
   WHERE schemaname = 'storage' AND tablename = 'objects'
     AND permissive = 'PERMISSIVE'
     AND cmd IN ('INSERT', 'UPDATE', 'ALL')
     AND roles && ARRAY['public', 'anon', 'authenticated']::name[]
     AND (
       coalesce(with_check, qual, '') NOT LIKE '%bucket_id%'
       OR (
         (
           coalesce(with_check, qual) LIKE '%''personalization-images''%'
           OR coalesce(with_check, qual) LIKE '%''personalization-images-secondary''%'
           OR coalesce(with_check, qual) LIKE '%''mockup-art-files''%'
         )
         AND coalesce(with_check, qual) NOT LIKE '%storage.extension%'
       )
     );
  IF v_sobra IS NOT NULL THEN
    RAISE EXCEPTION 'EDG-34: policy de escrita sem filtro de extensao: %', v_sobra;
  END IF;
END $edg34_assert$;

-- =====================================================
-- Down (reversao) - recoloca o estado medido em 26/12/2026
-- =====================================================
--   CREATE POLICY "Acesso de inserção para usuários autenticados em personalization-images"
--     ON storage.objects FOR INSERT TO authenticated
--     WITH CHECK (bucket_id = 'personalization-images');
--   CREATE POLICY "Users can upload their own art files" ON storage.objects
--     FOR INSERT TO authenticated
--     WITH CHECK (bucket_id = 'mockup-art-files'
--                 AND (storage.foldername(name))[1] = auth.uid()::text);
--   CREATE POLICY "Authenticated upload personalization secondary" ON storage.objects
--     FOR INSERT TO authenticated
--     WITH CHECK (bucket_id = 'personalization-images-secondary');
--   DROP POLICY IF EXISTS "Users can upload own personalization images" ON storage.objects;
--   CREATE POLICY "Users can upload own personalization images" ON storage.objects
--     FOR INSERT TO authenticated
--     WITH CHECK (bucket_id = 'personalization-images'
--                 AND owner = (SELECT auth.uid())
--                 AND (storage.foldername(name))[1] IS NOT NULL
--                 AND (storage.foldername(name))[1] <> 'verified'
--                 AND storage.extension(name) IN (
--                   'jpg', 'jpeg', 'png', 'webp', 'gif', 'avif', 'heic', 'bmp'));
--   DROP POLICY IF EXISTS "Authenticated users can update own personalization images" ON storage.objects;
--   CREATE POLICY "Authenticated users can update own personalization images" ON storage.objects
--     FOR UPDATE TO authenticated
--     USING (bucket_id = 'personalization-images' AND owner = auth.uid())
--     WITH CHECK (bucket_id = 'personalization-images' AND owner = auth.uid());
--   DROP POLICY IF EXISTS "Users upload own art files to storage" ON storage.objects;
--   CREATE POLICY "Users upload own art files to storage" ON storage.objects
--     FOR INSERT TO public
--     WITH CHECK (bucket_id = 'mockup-art-files'
--                 AND auth.uid()::text = (storage.foldername(name))[1]);
--   DROP POLICY IF EXISTS "Users update own art files in storage" ON storage.objects;
--   CREATE POLICY "Users update own art files in storage" ON storage.objects
--     FOR UPDATE TO public
--     USING (bucket_id = 'mockup-art-files'
--            AND auth.uid()::text = (storage.foldername(name))[1]);
