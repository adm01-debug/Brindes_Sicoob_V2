-- Desfaz 20261224150000 (capacidade fisica no orcamento).
-- Cada coluna so sai vazia.
\set ON_ERROR_STOP on
BEGIN;
DROP FUNCTION IF EXISTS public.sicoob_conferir_caixa_do_kit(jsonb,jsonb);
DROP FUNCTION IF EXISTS public.sicoob_registrar_conferencia_fisica_do_kit(uuid,jsonb,jsonb);
DO $g$ BEGIN IF EXISTS (SELECT 1 FROM public.quotes WHERE kit_caixa_volume_cm3 IS NOT NULL) THEN RAISE EXCEPTION 'desfazer recusado: quotes.kit_caixa_volume_cm3 tem dado'; END IF; ALTER TABLE public.quotes DROP COLUMN IF EXISTS kit_caixa_volume_cm3; END $g$;
DO $g$ BEGIN IF EXISTS (SELECT 1 FROM public.quotes WHERE kit_conferencia_fisica IS NOT NULL) THEN RAISE EXCEPTION 'desfazer recusado: quotes.kit_conferencia_fisica tem dado'; END IF; ALTER TABLE public.quotes DROP COLUMN IF EXISTS kit_conferencia_fisica; END $g$;
DO $g$ BEGIN IF EXISTS (SELECT 1 FROM public.quotes WHERE kit_conferencia_motivo IS NOT NULL) THEN RAISE EXCEPTION 'desfazer recusado: quotes.kit_conferencia_motivo tem dado'; END IF; ALTER TABLE public.quotes DROP COLUMN IF EXISTS kit_conferencia_motivo; END $g$;
DO $g$ BEGIN IF EXISTS (SELECT 1 FROM public.quotes WHERE kit_ocupacao_percent IS NOT NULL) THEN RAISE EXCEPTION 'desfazer recusado: quotes.kit_ocupacao_percent tem dado'; END IF; ALTER TABLE public.quotes DROP COLUMN IF EXISTS kit_ocupacao_percent; END $g$;
DO $g$ BEGIN IF EXISTS (SELECT 1 FROM public.quotes WHERE kit_peso_total_g IS NOT NULL) THEN RAISE EXCEPTION 'desfazer recusado: quotes.kit_peso_total_g tem dado'; END IF; ALTER TABLE public.quotes DROP COLUMN IF EXISTS kit_peso_total_g; END $g$;
DROP INDEX IF EXISTS public.quotes_kit_revisao_tecnica_idx;
COMMIT;
