-- Desfaz 20261224140000 (parametros operacionais por cooperativa).
-- Recusa tirar a tabela se houver parametro cadastrado.
\set ON_ERROR_STOP on
BEGIN;
DROP FUNCTION IF EXISTS public.sicoob_definir_parametros_cooperativa(uuid,integer,integer,numeric,integer,text);
DROP FUNCTION IF EXISTS public.sicoob_parametros_vigentes(uuid);
DO $g$
BEGIN
  IF to_regclass('public.sicoob_parametros_cooperativa') IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM public.sicoob_parametros_cooperativa) THEN
      RAISE EXCEPTION 'desfazer recusado: sicoob_parametros_cooperativa tem dado';
    END IF;
    DROP TABLE public.sicoob_parametros_cooperativa;
  END IF;
END
$g$;
COMMIT;
