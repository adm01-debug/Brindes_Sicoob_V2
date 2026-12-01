-- Fecha o bucket `personalization-images-secondary`, que estava público,
-- sem limite de tamanho, sem restrição de MIME e gravável por qualquer
-- usuário autenticado.
--
-- Medido em produção (`cfmzkthhgliqelozlmwu`) em 01/12/2026:
--
--   bucket                             public  file_size_limit  allowed_mime_types  objetos
--   personalization-images              false   5 MiB            null                0
--   personalization-images-secondary    TRUE    null             null                0
--
--   policies em storage.objects para o secundário:
--     "Public Access Secondary"        SELECT  role public         USING  bucket_id = '...-secondary'
--     "Authenticated Upload Secondary" INSERT  role public         CHECK  bucket_id = '...-secondary'
--                                                                         AND auth.role() = 'authenticated'
--
-- Origem: 20260513184639 criou o bucket "for parity" com o primário, mas
-- público e com as duas policies acima. Na prática ficou o oposto do primário,
-- que exige `authenticated` para ler e gravar.
--
-- Risco concreto: qualquer usuário autenticado podia subir arquivo de qualquer
-- tipo e qualquer tamanho, e o conteúdo ficava legível por qualquer pessoa na
-- internet, sem passar pela quarentena de upload (SIC-072 / PLC-40). É hospedagem
-- aberta dentro do projeto.
--
-- Nada é apagado: o bucket tem **0 objetos** e **nenhuma referência** em `src/`,
-- `supabase/functions` ou `scripts/` (só a migration que o criou). A mudança é de
-- configuração e de policy; se um dia o bucket for usado, ele passa a seguir o
-- mesmo contrato do primário.

UPDATE storage.buckets
   SET public = false,
       file_size_limit = 5242880
 WHERE id = 'personalization-images-secondary';

-- As duas policies abertas saem e entram as equivalentes do bucket primário:
-- leitura e gravação só para `authenticated`, nunca anônimo.
DROP POLICY IF EXISTS "Public Access Secondary" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated Upload Secondary" ON storage.objects;

DROP POLICY IF EXISTS "Authenticated read personalization secondary" ON storage.objects;
CREATE POLICY "Authenticated read personalization secondary"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'personalization-images-secondary');

DROP POLICY IF EXISTS "Authenticated upload personalization secondary" ON storage.objects;
CREATE POLICY "Authenticated upload personalization secondary"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'personalization-images-secondary');

DROP POLICY IF EXISTS "Owner manages personalization secondary" ON storage.objects;
CREATE POLICY "Owner manages personalization secondary"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'personalization-images-secondary'
  AND (owner = auth.uid() OR public.is_supervisor_or_above(auth.uid()))
);

-- Assercao: o lote roda numa única transação, então qualquer resíduo aberto
-- aborta a aplicação.
DO $sicoob_bucket_assert$
DECLARE
  v_publico boolean;
  v_limite bigint;
  v_abertas int;
BEGIN
  SELECT public, file_size_limit INTO v_publico, v_limite
    FROM storage.buckets WHERE id = 'personalization-images-secondary';

  IF v_publico IS NULL THEN
    RAISE EXCEPTION 'bucket personalization-images-secondary nao existe';
  END IF;
  IF v_publico THEN
    RAISE EXCEPTION 'bucket personalization-images-secondary continua publico';
  END IF;
  IF v_limite IS DISTINCT FROM 5242880 THEN
    RAISE EXCEPTION 'limite de tamanho do bucket secundario ficou em % (esperado 5242880)', v_limite;
  END IF;

  SELECT count(*) INTO v_abertas
    FROM pg_policies
   WHERE schemaname = 'storage' AND tablename = 'objects'
     AND policyname IN ('Public Access Secondary', 'Authenticated Upload Secondary');
  IF v_abertas > 0 THEN
    RAISE EXCEPTION 'as policies abertas do bucket secundario ainda existem (%)', v_abertas;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'storage' AND tablename = 'objects'
       AND policyname = 'Authenticated read personalization secondary'
       AND 'authenticated' = ANY(roles)
  ) THEN
    RAISE EXCEPTION 'policy de leitura autenticada do bucket secundario nao foi criada';
  END IF;
END $sicoob_bucket_assert$;

-- =====================================================
-- Down (reversão)
-- =====================================================
-- Estado anterior, medido antes desta migration: `public = true`,
-- `file_size_limit = NULL` e as duas policies abertas. Para reverter:
--
--   UPDATE storage.buckets SET public = true, file_size_limit = NULL
--    WHERE id = 'personalization-images-secondary';
--   DROP POLICY IF EXISTS "Authenticated read personalization secondary" ON storage.objects;
--   DROP POLICY IF EXISTS "Authenticated upload personalization secondary" ON storage.objects;
--   DROP POLICY IF EXISTS "Owner manages personalization secondary" ON storage.objects;
--   CREATE POLICY "Public Access Secondary" ON storage.objects
--     FOR SELECT USING (bucket_id = 'personalization-images-secondary');
--   CREATE POLICY "Authenticated Upload Secondary" ON storage.objects
--     FOR INSERT WITH CHECK (bucket_id = 'personalization-images-secondary'
--                            AND auth.role() = 'authenticated');
