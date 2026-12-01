-- FE-013: o bucket `avatars` só tinha escrita para admin (avatars_admin_write),
-- então o usuário comum não conseguia enviar a própria foto — tinha de pedir
-- ao administrador. Estas policies liberam escrita apenas na própria pasta.
--
-- Convenção de caminho usada pelo app: `{user_id}/avatar.{ext}`.
-- A checagem de pasta (storage.foldername) impede sobrescrever foto alheia.

DROP POLICY IF EXISTS avatars_own_write ON storage.objects;

CREATE POLICY avatars_own_write ON storage.objects
  FOR ALL
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  )
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );
