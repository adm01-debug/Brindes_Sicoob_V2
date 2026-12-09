-- DB-35: fecha EXECUTE de anon/authenticated na saude de entrega de webhooks.
--
-- A 20261207280000_qa63_alerta_de_webhooks criou a funcao SECURITY DEFINER e
-- revogou de PUBLIC, mas o ALTER DEFAULT PRIVILEGES do Supabase concede
-- EXECUTE explicito a anon/authenticated em toda funcao nova de public. O
-- grant explicito sobrevive ao REVOKE FROM PUBLIC, entao a funcao seguia
-- executavel por anon (gate compliance-audit: 1 violacao).
--
-- O unico consumidor e o cron sicoob-webhook-health, que roda como postgres.
-- service_role continua com EXECUTE para diagnostico manual.

REVOKE EXECUTE ON FUNCTION public.check_webhook_delivery_health() FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_webhook_delivery_health() TO service_role;
