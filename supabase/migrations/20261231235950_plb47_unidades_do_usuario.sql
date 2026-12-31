-- PLB-47 / SIC-015: mais de uma unidade por usuario.
--
-- `profiles.cooperativa_id`/`pa_id` descrevem UM vinculo. Quem atende mais de
-- um PA -- ou mais de uma cooperativa -- ficava sem a segunda unidade. O
-- `src/services/unitContextService.ts` e o `UnitContextSwitcher` do ramo ja
-- leem `user_unit_links` / `user_active_unit` e chamam `switch_active_unit`,
-- mas nenhuma migration criava essas tabelas (medido em
-- cfmzkthhgliqelozlmwu, 31/12/2026: ausentes no repositorio e em producao), e
-- era isso que reprovava o `check-runtime-refs`.
--
-- Regras:
--   * vinculo nunca sai de `profiles`: e uma colecao, com papel proprio;
--   * `user_active_unit` tem exatamente uma linha por usuario e so o proprio
--     usuario a ve;
--   * a troca e decidida no servidor (`switch_active_unit`) e recusa
--     cooperativa sem vinculo ativo e PA que nao pertenca a ela;
--   * `current_user_cooperativa_id()`/`current_user_pa_id()` passam a
--     preferir o contexto ativo -- sem isso o seletor nao teria efeito nas
--     policies existentes. Sem contexto ativo, devolvem o que devolviam antes.
--
-- Volta: supabase/volta/20261231235950_plb47_unidades_do_usuario.volta.sql

BEGIN;

CREATE TABLE IF NOT EXISTS public.user_unit_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  cooperativa_id uuid NOT NULL REFERENCES public.cooperativas(id) ON DELETE CASCADE,
  pa_id uuid REFERENCES public.postos_atendimento(id) ON DELETE CASCADE,
  papel text NOT NULL DEFAULT 'membro',
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_unit_links_papel_check CHECK (papel IN ('membro','gestor','coordenador')),
  CONSTRAINT user_unit_links_unico UNIQUE (user_id, cooperativa_id, pa_id)
);

CREATE INDEX IF NOT EXISTS user_unit_links_user_idx
  ON public.user_unit_links (user_id, ativo);

CREATE TABLE IF NOT EXISTS public.user_active_unit (
  user_id uuid PRIMARY KEY,
  cooperativa_id uuid NOT NULL REFERENCES public.cooperativas(id) ON DELETE CASCADE,
  pa_id uuid REFERENCES public.postos_atendimento(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_unit_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_active_unit ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Vinculos do proprio usuario" ON public.user_unit_links;
CREATE POLICY "Vinculos do proprio usuario" ON public.user_unit_links
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.is_support_supervisor());

DROP POLICY IF EXISTS "Contexto ativo do proprio usuario" ON public.user_active_unit;
CREATE POLICY "Contexto ativo do proprio usuario" ON public.user_active_unit
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- Escrita so pela funcao: um vinculo forjado daria acesso a dados de outra
-- cooperativa.
REVOKE ALL ON public.user_unit_links FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.user_active_unit FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.user_unit_links TO authenticated;
GRANT SELECT ON public.user_active_unit TO authenticated;

-- Semente: o vinculo que ja existia em `profiles` vira a primeira linha da
-- colecao. Idempotente -- rodar de novo nao duplica.
INSERT INTO public.user_unit_links (user_id, cooperativa_id, pa_id, papel)
SELECT p.user_id, p.cooperativa_id, p.pa_id, 'membro'
  FROM public.profiles p
 WHERE p.user_id IS NOT NULL
   AND p.cooperativa_id IS NOT NULL
ON CONFLICT DO NOTHING;

-- A versao anterior devolvia public.user_active_unit; aqui passa a devolver jsonb.
-- DROP antes do CREATE: CREATE OR REPLACE nao troca o tipo de retorno.
DROP FUNCTION IF EXISTS public.switch_active_unit(uuid,uuid);

CREATE OR REPLACE FUNCTION public.switch_active_unit(
  p_cooperativa_id uuid,
  p_pa_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_uid uuid := (SELECT auth.uid());
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'E preciso estar autenticado.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.user_unit_links l
     WHERE l.user_id = v_uid
       AND l.ativo
       AND l.cooperativa_id = p_cooperativa_id
  ) THEN
    RAISE EXCEPTION 'Voce nao tem vinculo ativo com esta cooperativa.';
  END IF;

  IF p_pa_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.user_unit_links l
     WHERE l.user_id = v_uid
       AND l.ativo
       AND l.cooperativa_id = p_cooperativa_id
       AND l.pa_id = p_pa_id
  ) THEN
    RAISE EXCEPTION 'Este ponto de atendimento nao pertence a cooperativa escolhida.';
  END IF;

  INSERT INTO public.user_active_unit (user_id, cooperativa_id, pa_id, updated_at)
  VALUES (v_uid, p_cooperativa_id, p_pa_id, now())
  ON CONFLICT (user_id) DO UPDATE
    SET cooperativa_id = EXCLUDED.cooperativa_id,
        pa_id = EXCLUDED.pa_id,
        updated_at = now();

  RETURN jsonb_build_object('cooperativaId', p_cooperativa_id, 'paId', p_pa_id);
END;
$function$;

REVOKE ALL ON FUNCTION public.switch_active_unit(uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.switch_active_unit(uuid,uuid) TO authenticated;

-- Contexto ativo manda nas policies; sem ele, devolve o de `profiles` como
-- antes desta migration.
CREATE OR REPLACE FUNCTION public.current_user_cooperativa_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  SELECT coalesce(
    (SELECT u.cooperativa_id FROM public.user_active_unit u
      WHERE u.user_id = (SELECT auth.uid())),
    (SELECT profile.cooperativa_id
       FROM public.profiles AS profile
      WHERE (profile.user_id = (SELECT auth.uid()) OR profile.id = (SELECT auth.uid()))
        AND profile.is_active IS TRUE
        AND profile.deleted_at IS NULL
      LIMIT 1)
  );
$function$;

CREATE OR REPLACE FUNCTION public.current_user_pa_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  SELECT coalesce(
    (SELECT u.pa_id FROM public.user_active_unit u
      WHERE u.user_id = (SELECT auth.uid())),
    (SELECT profile.pa_id
       FROM public.profiles AS profile
      WHERE (profile.user_id = (SELECT auth.uid()) OR profile.id = (SELECT auth.uid()))
        AND profile.is_active IS TRUE
        AND profile.deleted_at IS NULL
      LIMIT 1)
  );
$function$;

COMMIT;