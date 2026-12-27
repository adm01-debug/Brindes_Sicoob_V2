-- SIC-015: quem atende mais de um PA (ou mais de uma cooperativa) nao conseguia
-- trabalhar. O modelo era `profiles.cooperativa_id` + `profiles.pa_id`, um
-- vinculo unico e fixo: a segunda unidade simplesmente nao existia para o
-- usuario, e o cabecalho nunca dizia em nome de qual unidade ele comprava.
--
-- Aqui nasce a colecao de vinculos. `profiles.cooperativa_id`/`pa_id` continuam
-- valendo como vinculo principal, entao nada que ja lia aquelas colunas quebra;
-- a partir de agora elas passam a ser derivadas do contexto ativo.

CREATE TABLE IF NOT EXISTS public.user_unit_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  cooperativa_id uuid NOT NULL REFERENCES public.cooperativas(id) ON DELETE CASCADE,
  pa_id uuid REFERENCES public.postos_atendimento(id) ON DELETE CASCADE,
  papel text NOT NULL DEFAULT 'membro'
    CHECK (papel IN ('membro', 'gestor', 'coordenador')),
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Um vinculo por (usuario, cooperativa, PA). PA nulo = vinculo com a cooperativa
-- inteira, que tambem e unico.
CREATE UNIQUE INDEX IF NOT EXISTS user_unit_links_unico_idx
  ON public.user_unit_links (user_id, cooperativa_id, COALESCE(pa_id, '00000000-0000-0000-0000-000000000000'::uuid));

CREATE INDEX IF NOT EXISTS user_unit_links_user_idx
  ON public.user_unit_links (user_id, ativo);

CREATE INDEX IF NOT EXISTS user_unit_links_coop_idx
  ON public.user_unit_links (cooperativa_id, ativo);

-- Backfill: todo vinculo que ja existe em profiles vira linha na colecao, sem
-- duplicar quem ja tiver sido criado por outro caminho.
INSERT INTO public.user_unit_links (user_id, cooperativa_id, pa_id, papel)
SELECT p.user_id, p.cooperativa_id, p.pa_id,
       CASE WHEN p.cooperativa_id IS NOT NULL THEN 'membro' ELSE 'membro' END
FROM public.profiles p
WHERE p.cooperativa_id IS NOT NULL
ON CONFLICT DO NOTHING;

ALTER TABLE public.user_unit_links ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.user_unit_links FROM anon;
GRANT SELECT ON public.user_unit_links TO authenticated;

-- O usuario ve os proprios vinculos; supervisao/admin ve todos para atribuir.
DROP POLICY IF EXISTS "user_unit_links_le_proprios" ON public.user_unit_links;
CREATE POLICY "user_unit_links_le_proprios"
  ON public.user_unit_links FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_supervisor_or_above());

-- ---------------------------------------------------------------------------
-- Contexto ativo: a unidade em que o usuario esta trabalhando agora.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_active_unit (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  cooperativa_id uuid NOT NULL REFERENCES public.cooperativas(id) ON DELETE CASCADE,
  pa_id uuid REFERENCES public.postos_atendimento(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_active_unit ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.user_active_unit FROM anon;
GRANT SELECT ON public.user_active_unit TO authenticated;

DROP POLICY IF EXISTS "user_active_unit_le_proprio" ON public.user_active_unit;
CREATE POLICY "user_active_unit_le_proprio"
  ON public.user_active_unit FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_supervisor_or_above());

-- A cooperativa e o PA que valem para o usuario logado passam a ser o contexto
-- ativo quando ele existe, senao o vinculo principal de profiles. As funcoes ja
-- usadas por policies e por RPCs do app sao reescritas -- nada novo para migrar.
CREATE OR REPLACE FUNCTION public.current_user_cooperativa_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $function$
  SELECT COALESCE(
    (SELECT u.cooperativa_id FROM public.user_active_unit u WHERE u.user_id = auth.uid()),
    (SELECT p.cooperativa_id FROM public.profiles p WHERE p.user_id = auth.uid() LIMIT 1)
  );
$function$;

CREATE OR REPLACE FUNCTION public.current_user_pa_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $function$
  SELECT COALESCE(
    (SELECT u.pa_id FROM public.user_active_unit u WHERE u.user_id = auth.uid()),
    (SELECT p.pa_id FROM public.profiles p WHERE p.user_id = auth.uid() LIMIT 1)
  );
$function$;

REVOKE ALL ON FUNCTION public.current_user_cooperativa_id() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.current_user_pa_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_user_cooperativa_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_pa_id() TO authenticated;

-- ---------------------------------------------------------------------------
-- Troca de contexto: o servidor confere o vinculo, nunca confia no cliente.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.switch_active_unit(
  p_cooperativa_id uuid,
  p_pa_id uuid DEFAULT NULL
)
RETURNS public.user_active_unit
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_row public.user_active_unit%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '28000', MESSAGE = 'Sessao obrigatoria para trocar de unidade.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.user_unit_links l
    WHERE l.user_id = auth.uid()
      AND l.cooperativa_id = p_cooperativa_id
      AND l.ativo
      AND (p_pa_id IS NULL OR l.pa_id IS NULL OR l.pa_id = p_pa_id)
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '42501',
      MESSAGE = 'Sem vinculo ativo com esta unidade.';
  END IF;

  -- O PA escolhido precisa ser da cooperativa escolhida, senao o contexto grava
  -- uma combinacao que nao existe.
  IF p_pa_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.postos_atendimento pa
    WHERE pa.id = p_pa_id AND pa.cooperativa_id = p_cooperativa_id
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '23503',
      MESSAGE = 'PA nao pertence a cooperativa selecionada.';
  END IF;

  INSERT INTO public.user_active_unit (user_id, cooperativa_id, pa_id)
  VALUES (auth.uid(), p_cooperativa_id, p_pa_id)
  ON CONFLICT (user_id) DO UPDATE
    SET cooperativa_id = EXCLUDED.cooperativa_id,
        pa_id = EXCLUDED.pa_id,
        updated_at = now()
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$function$;

REVOKE ALL ON FUNCTION public.switch_active_unit(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.switch_active_unit(uuid, uuid) TO authenticated;

COMMENT ON TABLE public.user_unit_links IS
  'SIC-015: colecao de vinculos do usuario. profiles.cooperativa_id/pa_id seguem como vinculo principal.';
COMMENT ON TABLE public.user_active_unit IS
  'SIC-015: unidade em que o usuario esta trabalhando agora; current_user_cooperativa_id()/current_user_pa_id() leem daqui.';
COMMENT ON FUNCTION public.switch_active_unit(uuid, uuid) IS
  'SIC-015: troca de contexto com verificacao de vinculo ativo no servidor.';
COMMENT ON FUNCTION public.current_user_cooperativa_id() IS
  'SIC-015: contexto ativo quando definido, senao vinculo principal de profiles.';
COMMENT ON FUNCTION public.current_user_pa_id() IS
  'SIC-015: PA do contexto ativo quando definido, senao PA principal de profiles.';
