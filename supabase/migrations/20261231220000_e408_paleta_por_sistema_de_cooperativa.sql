-- E408: paleta de tela por SISTEMA de cooperativa (Sicoob, Sicredi, Unimed, Cresol).
--
-- Decisao do dono em 04/12/2026: cor em 3 niveis e, por sistema, neutras + verde
-- (Sicoob, Sicredi, Unimed) ou neutras + laranja (Cresol). A cor vem do cadastro
-- do Gifts, entao `sicoob_centrais.primary_color` continua sendo o valor editavel
-- por central; o que falta e saber DE QUAL SISTEMA cada central e.
--
-- Sem esta coluna o portal trata toda cooperativa como Sicoob e uma central Cresol
-- veria o turquesa do Sicoob.

ALTER TABLE public.sicoob_centrais
  ADD COLUMN IF NOT EXISTS sistema text;

ALTER TABLE public.sicoob_centrais
  DROP CONSTRAINT IF EXISTS sicoob_centrais_sistema_check;

ALTER TABLE public.sicoob_centrais
  ADD CONSTRAINT sicoob_centrais_sistema_check
  CHECK (sistema IS NULL OR sistema IN ('sicoob', 'sicredi', 'unimed', 'cresol'));

COMMENT ON COLUMN public.sicoob_centrais.sistema IS
  'Sistema de cooperativa da central (E408). Nulo = Sicoob, o sistema que o portal ja assumia.';

-- Backfill: as centrais existentes sao todas Sicoob.
UPDATE public.sicoob_centrais SET sistema = 'sicoob' WHERE sistema IS NULL;

CREATE OR REPLACE FUNCTION public.paleta_da_central(p_central_id uuid)
RETURNS TABLE (sistema text, cor_base text, brand_hsl text, brand_hover_hsl text, brand_active_hsl text, brand_foreground_hsl text)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  WITH base AS (
    SELECT
      COALESCE(c.sistema, 'sicoob') AS sistema,
      -- cor: a do cadastro da central; sem cor, a base do sistema (Sicoob turquesa,
      -- Sicredi/Unimed/Cresol). Vazio tambem cai no padrao do sistema.
      CASE
        WHEN c.primary_color IS NULL OR btrim(c.primary_color) = '' THEN
          CASE COALESCE(c.sistema, 'sicoob')
            WHEN 'cresol' THEN '#F58220'
            WHEN 'sicredi' THEN '#3FA110'
            WHEN 'unimed' THEN '#00995D'
            ELSE '#00AE9D'
          END
        ELSE btrim(c.primary_color)
      END AS hex
    FROM public.sicoob_centrais c
    WHERE c.id = p_central_id
  ), rgb AS (
    SELECT sistema, hex,
      (get_byte(decode(substr(hex, 2, 6), 'hex'), 0) / 255.0)::numeric AS r,
      (get_byte(decode(substr(hex, 2, 6), 'hex'), 1) / 255.0)::numeric AS g,
      (get_byte(decode(substr(hex, 2, 6), 'hex'), 2) / 255.0)::numeric AS b
    FROM base
    WHERE length(hex) >= 7
  ), hsl AS (
    SELECT sistema, hex,
      -- matiz em graus 0..360
      CASE
        WHEN mx = mn THEN 0
        WHEN mx = r THEN ((60 * (g - b) / (mx - mn)) + 360)::int % 360
        WHEN mx = g THEN (60 * (b - r) / (mx - mn) + 120)::int
        ELSE (60 * (r - g) / (mx - mn) + 240)::int
      END AS hue,
      -- saturacao em % (0..100), ja arredondada uma vez
      round(
        CASE WHEN mx = mn THEN 0
             ELSE ((mx - mn) / (1 - abs(mx + mn - 1))) * 100
        END
      )::int AS sat,
      0.2126 * r + 0.7152 * g + 0.0722 * b AS luminance
    FROM (SELECT sistema, hex, r, g, b, greatest(r, g, b) AS mx, least(r, g, b) AS mn FROM rgb) m
  )
  SELECT
    sistema,
    hex,
    format('%s %s%% 34%%', hue, sat),
    format('%s %s%% 30%%', hue, sat),
    format('%s %s%% 26%%', hue, sat),
    -- texto sobre a marca: branco em cor escura (luminancia < 0.5), escuro em cor clara
    CASE WHEN luminance < 0.5 THEN '0 0% 100%' ELSE '190 100% 13%' END
  FROM hsl;
$$;

-- A funcao e SEGURANCA INVOKER (padrao): quem chama precisa de SELECT em sicoob_centrais,
-- e o RLS da tabela continua valendo. Nao vaza dados de outra cooperativa.
REVOKE ALL ON FUNCTION public.paleta_da_central(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.paleta_da_central(uuid) TO authenticated;
