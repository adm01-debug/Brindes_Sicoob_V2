-- Desfazer de 20261231150000_sic002_consolidada_sem_singular_id.sql (SIC-002).
-- Volta ao estado anterior: sem profiles.central_id, sem as funcoes de visao
-- consolidada (get_user_central_id, vincular_usuario_central,
-- central_visao_consolidada). A view v_sicoob_hierarchy nao e tocada por esta
-- migration e continua como esta.
--
-- Ordem: funcoes primeiro (a de visao le profiles.central_id), depois a coluna.
\set ON_ERROR_STOP on
BEGIN;

DROP FUNCTION IF EXISTS public.central_visao_consolidada(integer);
DROP FUNCTION IF EXISTS public.vincular_usuario_central(uuid, uuid);
DROP FUNCTION IF EXISTS public.get_user_central_id();

DROP INDEX IF EXISTS public.idx_profiles_central_id;

-- Guarda: nao apagar a coluna se ela tiver vinculo gravado. Perder o vinculo
-- usuario->central em silencio rebaixaria todo mundo para "sem central".
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'central_id')
     AND EXISTS (SELECT 1 FROM public.profiles WHERE central_id IS NOT NULL) THEN
    RAISE EXCEPTION 'SIC-002 desfazer: profiles.central_id tem vinculo gravado. Nao apagar.';
  END IF;
  ALTER TABLE public.profiles DROP COLUMN IF EXISTS central_id;
END $$;

COMMIT;