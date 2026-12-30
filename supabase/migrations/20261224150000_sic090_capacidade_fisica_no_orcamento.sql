-- SIC-090: capacidade fisica da embalagem gravada no orcamento do kit.
--
-- O kit builder ja calcula ocupacao no navegador, mas o orcamento gerado por
-- `sicoob_create_kit_quote` nao guardava essa conferencia nem a exigia. Um kit
-- que nao cabe na caixa era descoberto na separacao, quando o preco ja estava
-- aprovado. Aqui a conferencia passa a viajar com o orcamento.
--
-- Duas situacoes:
--   * dado fisico completo  -> ocupacao e peso gravados, com veredito;
--   * dado fisico faltando  -> orcamento nasce marcado `revisao_tecnica`.
-- Nao existe "provavelmente cabe": sem dimensao, a resposta e revisao humana.

ALTER TABLE public.quotes
  ADD COLUMN IF NOT EXISTS kit_caixa_volume_cm3 numeric(12,2),
  ADD COLUMN IF NOT EXISTS kit_ocupacao_percent numeric(6,1),
  ADD COLUMN IF NOT EXISTS kit_peso_total_g integer,
  ADD COLUMN IF NOT EXISTS kit_conferencia_fisica text,
  ADD COLUMN IF NOT EXISTS kit_conferencia_motivo text;

COMMENT ON COLUMN public.quotes.kit_ocupacao_percent IS
  'SIC-090: ocupacao do volume util da caixa (volume da caixa x 0.75). Nulo quando o dado fisico nao permite calcular.';
COMMENT ON COLUMN public.quotes.kit_conferencia_fisica IS
  'SIC-090: resultado da conferencia fisica. `completo` = calculado; `revisao_tecnica` = falta dado e alguem precisa conferir.';

ALTER TABLE public.quotes
  DROP CONSTRAINT IF EXISTS quotes_kit_conferencia_valida;
ALTER TABLE public.quotes
  ADD CONSTRAINT quotes_kit_conferencia_valida
  CHECK (kit_conferencia_fisica IS NULL OR kit_conferencia_fisica IN ('completo', 'revisao_tecnica'));

CREATE INDEX IF NOT EXISTS quotes_kit_revisao_tecnica_idx
  ON public.quotes (created_at DESC)
  WHERE kit_conferencia_fisica = 'revisao_tecnica';

-- ---------------------------------------------------------------------------
-- Conferencia fisica. Espelha `src/lib/sicoob/kit-physical-fit.ts`; o teste
-- garante que a eficiencia de empacotamento (0.75) e a mesma dos dois lados.
--
-- O volume da caixa usa a dimensao INTERNA quando existe (`internal_*_cm`) e
-- so cai para a externa quando nao ha interna: o que os itens ocupam e o vao
-- de dentro. A tela do kit builder hoje usa a externa (`width_mm` convertido
-- em `transformToKitBox`), o que superestima a ocupacao — numero errado para
-- o lado seguro, mas errado. Aqui a conta e a certa.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sicoob_conferir_caixa_do_kit(
  p_box jsonb,
  p_items jsonb DEFAULT '[]'::jsonb
)
RETURNS TABLE (
  situacao text,
  volume_caixa_cm3 numeric,
  ocupacao_percent numeric,
  peso_total_g integer,
  motivo text
)
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  v_eficiencia constant numeric := 0.75;
  v_interno constant boolean :=
    COALESCE(NULLIF(p_box ->> 'internal_width_cm', '')::numeric, 0) > 0
    AND COALESCE(NULLIF(p_box ->> 'internal_height_cm', '')::numeric, 0) > 0
    AND COALESCE(NULLIF(p_box ->> 'internal_depth_cm', '')::numeric, 0) > 0;
  v_largura numeric;
  v_altura numeric;
  v_profundidade numeric;
  v_peso_max numeric := NULLIF(p_box ->> 'max_weight_g', '')::numeric;
  v_volume numeric;
  v_volume_itens numeric := 0;
  v_peso numeric := 0;
  v_sem_dimensao integer := 0;
  v_total_linhas integer := 0;
BEGIN
  p_items := COALESCE(p_items, '[]'::jsonb);
  IF v_interno THEN
    v_largura := NULLIF(p_box ->> 'internal_width_cm', '')::numeric;
    v_altura := NULLIF(p_box ->> 'internal_height_cm', '')::numeric;
    v_profundidade := NULLIF(p_box ->> 'internal_depth_cm', '')::numeric;
  ELSE
    v_largura := NULLIF(p_box ->> 'width_cm', '')::numeric;
    v_altura := NULLIF(p_box ->> 'height_cm', '')::numeric;
    v_profundidade := NULLIF(p_box ->> 'depth_cm', '')::numeric;
  END IF;

  IF v_largura IS NULL OR v_altura IS NULL OR v_profundidade IS NULL
     OR v_largura <= 0 OR v_altura <= 0 OR v_profundidade <= 0 THEN
    situacao := 'revisao_tecnica';
    motivo := 'A caixa não tem largura, altura e profundidade informadas.';
    RETURN NEXT;
    RETURN;
  END IF;

  v_volume := v_largura * v_altura * v_profundidade;

  SELECT
    count(*),
    count(*) FILTER (WHERE COALESCE(NULLIF(item ->> 'volume_cm3', '')::numeric, 0) <= 0)
  INTO v_total_linhas, v_sem_dimensao
  FROM jsonb_array_elements(p_items) AS item;

  IF v_total_linhas = 0 THEN
    situacao := 'revisao_tecnica';
    volume_caixa_cm3 := round(v_volume, 2);
    motivo := 'O kit não tem itens para conferir.';
    RETURN NEXT;
    RETURN;
  END IF;

  IF v_sem_dimensao > 0 THEN
    situacao := 'revisao_tecnica';
    volume_caixa_cm3 := round(v_volume, 2);
    motivo := format('%s item(ns) do kit sem dimensão cadastrada — a ocupação não pode ser calculada.', v_sem_dimensao);
    RETURN NEXT;
    RETURN;
  END IF;

  SELECT
    COALESCE(sum(
      ((item ->> 'volume_cm3')::numeric) * GREATEST(COALESCE((item ->> 'quantity')::numeric, 0), 0)
    ), 0),
    COALESCE(sum(
      COALESCE(NULLIF(item ->> 'weight_g', '')::numeric, 0) * GREATEST(COALESCE((item ->> 'quantity')::numeric, 0), 0)
    ), 0)
  INTO v_volume_itens, v_peso
  FROM jsonb_array_elements(p_items) AS item;

  situacao := 'completo';
  volume_caixa_cm3 := round(v_volume, 2);
  ocupacao_percent := round((v_volume_itens / (v_volume * v_eficiencia)) * 100, 1);
  peso_total_g := round(v_peso)::integer;
  motivo := CASE
    WHEN v_peso_max IS NOT NULL AND v_peso > v_peso_max THEN 'peso acima do suportado pela embalagem'
    WHEN round((v_volume_itens / (v_volume * v_eficiencia)) * 100, 1) > 100 THEN 'não cabe na caixa'
    ELSE NULL
  END;
  RETURN NEXT;
END;
$$;

COMMENT ON FUNCTION public.sicoob_conferir_caixa_do_kit(jsonb, jsonb) IS
  'SIC-090: confere ocupacao e peso do kit contra a caixa. Sem dado fisico devolve revisao_tecnica em vez de presumir que cabe.';

REVOKE ALL ON FUNCTION public.sicoob_conferir_caixa_do_kit(jsonb, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sicoob_conferir_caixa_do_kit(jsonb, jsonb) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Liga a conferencia no orcamento do kit.
-- O corpo original de `sicoob_create_kit_quote` continua intacto: a conferencia
-- roda na mesma transacao e grava o resultado na linha recem-criada. Alterar o
-- INSERT existente duplicaria a logica de preco; aqui so acrescenta o fisico.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sicoob_registrar_conferencia_fisica_do_kit(
  p_quote_id uuid,
  p_box jsonb,
  p_items jsonb
)
RETURNS public.quotes
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  -- A funcao devolve TABLE, que nao e relacao: %ROWTYPE procuraria uma tabela
  -- com esse nome e a migration quebrava ao aplicar. RECORD funciona.
  v_conf record;
  v_quote public.quotes;
BEGIN
  SELECT * INTO v_conf FROM public.sicoob_conferir_caixa_do_kit(p_box, p_items);

  UPDATE public.quotes q
     SET kit_caixa_volume_cm3 = v_conf.volume_caixa_cm3,
         kit_ocupacao_percent = v_conf.ocupacao_percent,
         kit_peso_total_g = v_conf.peso_total_g,
         kit_conferencia_fisica = v_conf.situacao,
         kit_conferencia_motivo = v_conf.motivo
   WHERE q.id = p_quote_id
     AND q.status = 'draft'
  RETURNING * INTO v_quote;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING
      ERRCODE = '22023',
      MESSAGE = 'Conferência física só pode ser registrada em orçamento em rascunho.';
  END IF;

  RETURN v_quote;
END;
$$;

COMMENT ON FUNCTION public.sicoob_registrar_conferencia_fisica_do_kit(uuid, jsonb, jsonb) IS
  'SIC-090: grava a conferencia fisica do kit no orcamento em rascunho. Depois do envio o orcamento fica congelado como qualquer outro campo.';

REVOKE ALL ON FUNCTION public.sicoob_registrar_conferencia_fisica_do_kit(uuid, jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sicoob_registrar_conferencia_fisica_do_kit(uuid, jsonb, jsonb) TO authenticated, service_role;
