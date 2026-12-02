-- ADM-19: as feature flags lidas pelo front (`feature_cart_system`,
-- `feature_marketing_newsletter`) nunca foram semeadas em produção —
-- `system_settings` está vazia, então o admin não tinha linha para alternar
-- e o UPDATE do toggle não afetava nenhuma linha (ficava "salvo" sem efeito).
-- Seed idempotente: se a linha já existir, o valor atual é preservado.
INSERT INTO public.system_settings (key, value, description)
VALUES
  ('feature_cart_system', 'true'::jsonb, 'Ativa o sistema de carrinhos persistentes (B2C/Legado)'),
  ('feature_marketing_newsletter', 'true'::jsonb, 'Ativa o módulo de captura de newsletter')
ON CONFLICT (key) DO NOTHING;

DO $assert$
DECLARE
  faltando int;
BEGIN
  SELECT count(*) INTO faltando
  FROM (VALUES ('feature_cart_system'), ('feature_marketing_newsletter')) AS f(key)
  WHERE NOT EXISTS (
    SELECT 1 FROM public.system_settings s WHERE s.key = f.key
  );

  IF faltando > 0 THEN
    RAISE EXCEPTION 'ADM-19: % feature flag(s) nao semeadas em system_settings', faltando;
  END IF;
END
$assert$;
