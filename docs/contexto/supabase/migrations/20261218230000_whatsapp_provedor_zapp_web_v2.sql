-- Canal WhatsApp passa a ser entregue pelo Zapp Web V2.
--
-- O catálogo `notification_channels` fechou `whatsapp` em `whatsapp_cloud` e
-- proibia a linha de existir ativa (`notification_channels_so_com_entrega_check`
-- aceitava só `email`/`push`). Desde que `dispatch-notification-queue` passou a
-- entregar o canal pela porta unica do Zapp (`external-send-message`, projeto
-- `brindes_sicoob`), o provedor real e o Zapp Web V2 e o canal tem entrega:
-- sem esta migration o administrador nao consegue ligar/desligar o canal pela
-- tela `/admin/notificacoes` (o upsert viola os dois CHECKs).
--
-- Continua valendo: `sms` e Twilio e so pode existir desligado.

ALTER TABLE public.notification_channels
  DROP CONSTRAINT IF EXISTS notification_channels_provider_check,
  DROP CONSTRAINT IF EXISTS notification_channels_so_com_entrega_check;

ALTER TABLE public.notification_channels
  ADD CONSTRAINT notification_channels_provider_check
    CHECK (
      (name = 'email' AND provider_name = 'resend')
      OR (name = 'push' AND provider_name = 'webpush')
      OR (name = 'whatsapp' AND provider_name = 'zapp_web_v2')
      OR (name = 'sms' AND provider_name = 'twilio')
    ),
  ADD CONSTRAINT notification_channels_so_com_entrega_check
    CHECK (name IN ('email', 'push', 'whatsapp') OR is_active IS NOT TRUE);

COMMENT ON COLUMN public.notification_channels.provider_name IS
  'Provedor do canal: resend (email), webpush (push), zapp_web_v2 (whatsapp), twilio (sms, sem entrega).';
