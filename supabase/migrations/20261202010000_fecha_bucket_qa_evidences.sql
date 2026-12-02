-- Fecha o bucket `qa-evidences`, que estava público e legível por anônimo.
--
-- Medido em produção (`cfmzkthhgliqelozlmwu`) em 02/12/2026:
--
--   bucket          public  file_size_limit  allowed_mime_types  objetos
--   qa-evidences    TRUE    null             null                0
--
--   policies em storage.objects para o bucket:
--     "Anyone can view QA evidences"    SELECT  role public  USING bucket_id = 'qa-evidences'
--     "Admins can upload QA evidences"  INSERT  role public  CHECK bucket_id = 'qa-evidences'
--                                                              AND EXISTS (SELECT 1 FROM profiles
--                                                                  WHERE id = auth.uid()
--                                                                    AND role = ANY (ARRAY['admin','diretoria']))
--
-- Risco concreto: evidência de QA é captura de tela do portal com dado real de
-- cliente, pedido e verba. Com `public = true` e a policy de SELECT para o papel
-- `public`, qualquer pessoa com a URL — que a própria tela publicava via
-- `getPublicUrl` e gravava em `qa_release_evidences.file_url` — lia o arquivo sem
-- autenticar. Não havia limite de tamanho nem de MIME.
--
-- Nada é apagado e nada quebra: `storage.objects` tem **0 objetos** neste bucket,
-- `public.qa_release_evidences` tem **0 linhas** e `public.qa_releases` tem **0
-- linhas**. O único consumidor é `src/pages/admin/qa/ReleaseEvidencesPage.tsx`,
-- que no mesmo commit passa a gravar o caminho do arquivo e a abrir por URL
-- assinada.
--
-- A policy de INSERT também sai do padrão legado: ela lia `profiles.role` com a
-- string `'diretoria'`, que **não existe** no enum `public.app_role`
-- ({admin,manager,vendedor,supervisor,dev,gestor_compras,gerente_pa,
-- comprador_pac,comprador_singular}) e tem **0 usuários** em `profiles`. O ramo
-- era morto. Entra o helper semântico `public.is_supervisor_or_above`, que cobre
-- dev/supervisor/admin/manager — ou seja, ninguém perde acesso.

UPDATE storage.buckets
   SET public = false,
       file_size_limit = 10485760
 WHERE id = 'qa-evidences';

DROP POLICY IF EXISTS "Anyone can view QA evidences" ON storage.objects;
DROP POLICY IF EXISTS "Admins can upload QA evidences" ON storage.objects;

DROP POLICY IF EXISTS "Supervisor reads qa evidences" ON storage.objects;
CREATE POLICY "Supervisor reads qa evidences"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'qa-evidences'
  AND public.is_supervisor_or_above(auth.uid())
);

DROP POLICY IF EXISTS "Supervisor uploads qa evidences" ON storage.objects;
CREATE POLICY "Supervisor uploads qa evidences"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'qa-evidences'
  AND public.is_supervisor_or_above(auth.uid())
);

DROP POLICY IF EXISTS "Supervisor removes qa evidences" ON storage.objects;
CREATE POLICY "Supervisor removes qa evidences"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'qa-evidences'
  AND public.is_supervisor_or_above(auth.uid())
);

-- Assercao: roda na mesma transacao, entao qualquer residuo aberto aborta.
DO $sicoob_qa_bucket_assert$
DECLARE
  v_publico boolean;
  v_policies_abertas integer;
BEGIN
  SELECT public INTO v_publico FROM storage.buckets WHERE id = 'qa-evidences';
  IF v_publico IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'qa-evidences continua publico apos a migration';
  END IF;

  SELECT count(*) INTO v_policies_abertas
    FROM pg_policies
   WHERE schemaname = 'storage'
     AND tablename = 'objects'
     AND 'public' = ANY (roles)
     AND (COALESCE(qual, '') LIKE '%qa-evidences%'
       OR COALESCE(with_check, '') LIKE '%qa-evidences%');
  IF v_policies_abertas <> 0 THEN
    RAISE EXCEPTION 'restaram % policy(s) com papel public sobre qa-evidences', v_policies_abertas;
  END IF;
END
$sicoob_qa_bucket_assert$;
