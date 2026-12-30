-- volta de 20261231150000_edg23_canal_sms_liberado.sql
\set ON_ERROR_STOP on
BEGIN;
-- devolve o CHECK de 20261218230000 (whatsapp pelo Zapp Web V2) e tira a
-- linha de sms; provider_check nao muda nesta migration.
ALTER TABLE public.notification_channels
  DROP CONSTRAINT IF EXISTS notification_channels_so_com_entrega_check;
ALTER TABLE public.notification_channels
  ADD CONSTRAINT notification_channels_so_com_entrega_check
    CHECK (name IN ('email', 'push', 'whatsapp') OR is_active IS NOT TRUE);
DELETE FROM public.notification_channels WHERE name = 'sms';
COMMIT;
