-- EDG-23: o canal SMS existia no catalogo (`notification_channels`) e na
-- preferencia (`notification_preferences.sms_enabled`), mas nao podia ser ligado:
-- o CHECK `notification_channels_so_com_entrega_check` (20261209140000) proibia
-- `is_active` para tudo que nao fosse email/push, porque nao havia entrega.
--
-- Com o adaptador Twilio (`dispatch-notification-queue/notification-sms.ts`) a
-- entrega existe, entao o canal sai da lista de "so desligado". A regra que
-- continua valendo: SMS e caro e so sai quando o colaborador liga o canal E a
-- instalacao tem `TWILIO_ACCOUNT_SID`/`TWILIO_AUTH_TOKEN`/`TWILIO_SMS_FROM`.
-- Sem as tres variaveis o adaptador devolve `skipped`, nunca erro.

ALTER TABLE public.notification_channels
  DROP CONSTRAINT IF EXISTS notification_channels_so_com_entrega_check;

ALTER TABLE public.notification_channels
  ADD CONSTRAINT notification_channels_so_com_entrega_check
    CHECK (name IN ('email', 'push', 'sms') OR is_active IS NOT TRUE);

COMMENT ON CONSTRAINT notification_channels_so_com_entrega_check ON public.notification_channels IS
  'EDG-23: email, push e sms tem entrega implementada; whatsapp segue so-desligado (usa o Zapp via fila, nao este catalogo de envio direto).';

-- Uma linha por canal com entrega, para o admin ter o que desligar sem apostar
-- na ausencia de linha. `config` fica vazio: segredo nunca entra aqui.
INSERT INTO public.notification_channels (name, provider_name, is_active, config)
VALUES
  ('email', 'resend', true, '{}'::jsonb),
  ('push', 'webpush', true, '{}'::jsonb),
  ('sms', 'twilio', false, '{}'::jsonb)
ON CONFLICT (name) DO NOTHING;
