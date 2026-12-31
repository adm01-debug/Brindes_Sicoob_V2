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
      COALESCE(
        NULLIF(c.primary_color, ''),
        CASE COALESCE(c.sistema, 'sicoob')
          WHEN 'cresol' THEN '#F58220'
          WHEN 'sicredi' THEN '#3FA110'
          WHEN 'unimed' THEN '#00995D'
          ELSE '#00AE9D'
        END
      ) AS hex
    FROM public.sicoob_centrais c
    WHERE c.id = p_central_id
  ), h AS (
    SELECT sistema, hex,
      (get_byte(decode(lpad(substr(hex, 2, 6), 6, '0'), 'hex'), 0) / 255.0) AS r,
      (get_byte(decode(lpad(substr(hex, 2, 6), 6, '0'), 'hex'), 1) / 255.0) AS g,
      (get_byte(decode(lpad(substr(hex, 2, 6), 6, '0'), 'hex'), 2) / 255.0) AS b
  ), m AS (
    SELECT sistema, hex, r, g, b, greatest(r, g, b) AS mx, least(r, g, b) AS mn
    FROM h
  ), hsl0 AS (
    SELECT sistema, hex, mx, mn,
      CASE WHEN mx = mn THEN 0
           WHEN mx = r THEN 60 * (((g - b) / (mx - mn)) % 6)
           WHEN mx = g THEN 60 * (((b - r) / (mx - mn)) + 2)
           ELSE 60 * (((r - g) / (mx - mn)) + 4)
      END AS hue,
      CASE WHEN mx = mn THEN 0 ELSE (mx - mn) / (1 - abs(mx + mn - 1)) END AS sat
    FROM m
  )
  SELECT
    sistema,
    hex,
    format('%s %s%% %s%%', round(hue), round(sat * 100), 34) AS brand_hsl,
    format('%s %s%% %s%%', round(hue), round(sat * 100), 30) AS brand_hover_hsl,
    format('%s %s%% %s%%', round(hue), round(sat * 100), 26) AS brand_active_hsl,
    -- texto sobre a marca: branco em cor escura, quase-preto em cor clara (WCAG AA)
    CASE WHEN sat * 1.0 * 0.34 < 0.55 THEN '0 0% 100%' ELSE '190 100% 13%' END AS brand_foreground_hsl
  FROM hsl0;
$$;

REVOKE ALL ON FUNCTION public.paleta_da_central(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.paleta_da_central(uuid) TO authenticated;
