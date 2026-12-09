-- Hub de notificações: canais (`notification_channels`) e modelos (`notification_templates`).
--
-- As duas tabelas existem desde mai/2026 e, medido em 09/12/2026, têm 0 linhas e
-- nenhum leitor nem escritor. Esta migration prepara o banco para a tela
-- `/admin/notificacoes` e para o consumo pelas edges:
--
-- notification_channels
--   1. SELECT passa de `is_admin OR true` (qualquer logado lia `config`) para só
--      `is_admin()`. A policy mantém o nome `sicoob_merged_*` para não mexer na
--      contagem das policies consolidadas que o runner confere.
--   2. `name`/`provider_name` fechados num catálogo, e `whatsapp`/`sms` só podem
--      existir desligados: não há entrega implementada para eles e "ativo" sem
--      entrega gera "enviado" que nunca sai.
--   3. `config` é só configuração NÃO secreta: objeto JSON sem chave com nome de
--      credencial e sem valor com cara de JWT. Segredo fica em `/admin/conexoes`
--      ou `supabase secrets`.
--   4. anon/PUBLIC perdem todos os privilégios; authenticated fica com
--      SELECT/INSERT/UPDATE (a RLS decide quem).
--
-- notification_templates
--   1. Hoje só existe SELECT (admin/dev, lendo `user_roles` direto). Passa a haver
--      SELECT/INSERT/UPDATE/DELETE por `is_admin()` (admin, dev e supervisor ativos).
--   2. CHECKs de canal, formato de sistema/evento e tamanho do texto (mesmos limites
--      do NotificationSchema de send-notification: 500 / 5000).
--   3. `updated_at`/`updated_by` preenchidos por trigger.
--
-- Sem seed: ausência de linha significa "usa o comportamento/texto padrão do código".

-- ---------------------------------------------------------------------------
-- notification_channels
-- ---------------------------------------------------------------------------
ALTER TABLE public.notification_channels ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sicoob_merged_3fcf5acd83273d07_select" ON public.notification_channels;

CREATE POLICY "sicoob_merged_3fcf5acd83273d07_select"
ON public.notification_channels
FOR SELECT
TO authenticated, service_role
USING (public.is_admin((SELECT auth.uid())));

REVOKE ALL ON TABLE public.notification_channels FROM PUBLIC;
REVOKE ALL ON TABLE public.notification_channels FROM anon;
REVOKE ALL ON TABLE public.notification_channels FROM authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.notification_channels TO authenticated;
GRANT ALL ON TABLE public.notification_channels TO service_role;

ALTER TABLE public.notification_channels
  DROP CONSTRAINT IF EXISTS notification_channels_name_check,
  DROP CONSTRAINT IF EXISTS notification_channels_provider_check,
  DROP CONSTRAINT IF EXISTS notification_channels_so_com_entrega_check,
  DROP CONSTRAINT IF EXISTS notification_channels_config_check;

ALTER TABLE public.notification_channels
  ADD CONSTRAINT notification_channels_name_check
    CHECK (name IN ('email', 'push', 'whatsapp', 'sms')),
  ADD CONSTRAINT notification_channels_provider_check
    CHECK (
      (name = 'email' AND provider_name = 'resend')
      OR (name = 'push' AND provider_name = 'webpush')
      OR (name = 'whatsapp' AND provider_name = 'whatsapp_cloud')
      OR (name = 'sms' AND provider_name = 'twilio')
    ),
  ADD CONSTRAINT notification_channels_so_com_entrega_check
    CHECK (name IN ('email', 'push') OR is_active IS NOT TRUE),
  ADD CONSTRAINT notification_channels_config_check
    CHECK (
      jsonb_typeof(config) = 'object'
      AND config::text !~* '"[a-z0-9_-]*(apikey|api[_-]?key|authorization|password|secret|token|bearer|cookie|service[_-]?role|webhook)[a-z0-9_-]*"\s*:'
      AND config::text !~ 'eyJ[A-Za-z0-9_-]{10,}[.][A-Za-z0-9_-]{10,}'
    );

COMMENT ON TABLE public.notification_channels IS
  'Catálogo de canais de entrega (kill switch global). Linha ausente = canal ativo. Leitura/escrita só is_admin(); config sem segredo (CHECK).';

-- ---------------------------------------------------------------------------
-- notification_templates
-- ---------------------------------------------------------------------------
ALTER TABLE public.notification_templates ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.notification_templates
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users (id) ON DELETE SET NULL;

ALTER TABLE public.notification_templates
  DROP CONSTRAINT IF EXISTS notification_templates_channel_check,
  DROP CONSTRAINT IF EXISTS notification_templates_chave_check,
  DROP CONSTRAINT IF EXISTS notification_templates_tamanho_check;

ALTER TABLE public.notification_templates
  ADD CONSTRAINT notification_templates_channel_check
    CHECK (channel IN ('app', 'email', 'whatsapp', 'push', 'sms')),
  ADD CONSTRAINT notification_templates_chave_check
    CHECK (system ~ '^[a-z][a-z0-9_]{1,63}$' AND event_type ~ '^[a-z][a-z0-9_]{1,63}$'),
  ADD CONSTRAINT notification_templates_tamanho_check
    CHECK (
      char_length(title_template) BETWEEN 1 AND 500
      AND char_length(message_template) BETWEEN 1 AND 5000
    );

CREATE OR REPLACE FUNCTION public.notification_templates_before_write()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'pg_catalog', 'public'
AS $function$
BEGIN
  NEW.updated_at := now();
  NEW.updated_by := (SELECT auth.uid());
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.notification_templates_before_write() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.notification_templates_before_write() FROM anon;

DROP TRIGGER IF EXISTS trg_notification_templates_before_write ON public.notification_templates;
CREATE TRIGGER trg_notification_templates_before_write
  BEFORE INSERT OR UPDATE ON public.notification_templates
  FOR EACH ROW EXECUTE FUNCTION public.notification_templates_before_write();

DROP POLICY IF EXISTS "admin_read_notification_templates" ON public.notification_templates;
DROP POLICY IF EXISTS "Admins leem modelos de notificacao" ON public.notification_templates;
DROP POLICY IF EXISTS "Admins criam modelos de notificacao" ON public.notification_templates;
DROP POLICY IF EXISTS "Admins editam modelos de notificacao" ON public.notification_templates;
DROP POLICY IF EXISTS "Admins removem modelos de notificacao" ON public.notification_templates;

CREATE POLICY "Admins leem modelos de notificacao"
ON public.notification_templates
FOR SELECT
TO authenticated
USING (public.is_admin((SELECT auth.uid())));

CREATE POLICY "Admins criam modelos de notificacao"
ON public.notification_templates
FOR INSERT
TO authenticated
WITH CHECK (public.is_admin((SELECT auth.uid())));

CREATE POLICY "Admins editam modelos de notificacao"
ON public.notification_templates
FOR UPDATE
TO authenticated
USING (public.is_admin((SELECT auth.uid())))
WITH CHECK (public.is_admin((SELECT auth.uid())));

CREATE POLICY "Admins removem modelos de notificacao"
ON public.notification_templates
FOR DELETE
TO authenticated
USING (public.is_admin((SELECT auth.uid())));

REVOKE ALL ON TABLE public.notification_templates FROM PUBLIC;
REVOKE ALL ON TABLE public.notification_templates FROM anon;
REVOKE ALL ON TABLE public.notification_templates FROM authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.notification_templates TO authenticated;
GRANT ALL ON TABLE public.notification_templates TO service_role;

COMMENT ON TABLE public.notification_templates IS
  'Textos de notificação editáveis por sistema/evento/canal. Linha ausente ou inválida = texto padrão do código (fallback obrigatório). Escrita só is_admin().';
