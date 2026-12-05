-- SIC-021 — a verba do PA deixou de ter caminho nao sancionado.
--
-- Medido em producao (02/12/2026, projeto cfmzkthhgliqelozlmwu): `pa_budgets`
-- tem 10 policies, entre elas a legada `sicoob_merged_ef57a9c715eba979_update`,
-- que e um OR de tres caminhos:
--   1. gestor_compras da mesma cooperativa;
--   2. `is_gerente_pa()` no proprio PA  <-- o gerente alterava a verba que ele
--      mesmo administra, sem segunda assinatura nem lastro;
--   3. admin / is_gestor_compras().
-- Ela convive com `pa_budgets_active_scope_update_guard` e, por ser OR, alarga o
-- que o guard permite. O caminho 2 e autoalteracao.
--
-- Toda escrita de verba no app passa pela RPC `salvar_verba_pa`
-- (src/pages/admin/AdminVerbasPage.tsx:168 e
--  src/pages/admin/sicoob/tabs/BudgetsTab.tsx:125); nao existe nenhum
-- `.update(`/`.insert(` em `pa_budgets` no frontend. Logo a policy legada so
-- servia de porta dos fundos.
--
-- A RPC tambem nao deixava lastro: ela alterava `verba_total` direto, e o livro
-- `pa_budget_entries` so rastreia reservado/comprometido/consumido (o CHECK de
-- `estado` nao aceita "total"), entao o reajuste nao aparecia em lugar nenhum.

-- 1. Fora o caminho nao sancionado.
DROP POLICY IF EXISTS sicoob_merged_ef57a9c715eba979_update ON public.pa_budgets;

-- 2. Trilha do ajuste. Tabela propria em vez de `pa_budget_entries` porque o
--    livro mede o consumo do saldo, e verba_total nao e saldo consumivel:
--    lancar la quebraria a reconciliacao de verba_reservada/comprometida/
--    consumida, que compara o agregado com a soma dos eventos por `estado`.
CREATE TABLE IF NOT EXISTS public.pa_budget_adjustments (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pa_budget_id  UUID NOT NULL REFERENCES public.pa_budgets(id) ON DELETE CASCADE,
  pa_id         UUID NOT NULL REFERENCES public.postos_atendimento(id) ON DELETE CASCADE,
  ano           INT NOT NULL,
  mes           INT NOT NULL,
  campo         TEXT NOT NULL,
  valor_anterior NUMERIC(14,2),
  valor_novo    NUMERIC(14,2),
  actor_id      UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  observacoes   TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT pa_budget_adjustments_campo_valido CHECK (
    campo IN ('verba_total', 'limite_alcada', 'observacoes', 'criacao')
  ),
  CONSTRAINT pa_budget_adjustments_mudou CHECK (
    campo <> 'criacao'
    OR valor_novo IS NOT NULL
    OR valor_anterior IS NULL
  )
);

CREATE INDEX IF NOT EXISTS idx_pba_budget ON public.pa_budget_adjustments(pa_budget_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pba_pa_competencia ON public.pa_budget_adjustments(pa_id, ano, mes);

ALTER TABLE public.pa_budget_adjustments ENABLE ROW LEVEL SECURITY;

-- Le quem ja pode ler a verba; nao ha caminho de escrita direta: a trilha so
-- nasce dentro de `salvar_verba_pa`.
DROP POLICY IF EXISTS pa_budget_adjustments_select ON public.pa_budget_adjustments;
CREATE POLICY pa_budget_adjustments_select ON public.pa_budget_adjustments
  FOR SELECT TO authenticated
USING (
    EXISTS (
      SELECT 1 FROM public.pa_budgets b
      WHERE b.id = pa_budget_adjustments.pa_budget_id
    )
  );

DROP POLICY IF EXISTS pa_budget_adjustments_anon_deny ON public.pa_budget_adjustments;
CREATE POLICY pa_budget_adjustments_anon_deny ON public.pa_budget_adjustments
  FOR ALL TO anon USING (false) WITH CHECK (false);

REVOKE ALL ON TABLE public.pa_budget_adjustments FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.pa_budget_adjustments TO authenticated, service_role;
GRANT INSERT ON TABLE public.pa_budget_adjustments TO service_role;
-- SIC-021 (parte 2) — `salvar_verba_pa` passa a registrar o ajuste.
CREATE OR REPLACE FUNCTION public.salvar_verba_pa(
  p_pa_id uuid,
  p_ano integer,
  p_mes integer,
  p_verba_total numeric,
  p_limite_alcada numeric DEFAULT NULL,
  p_observacoes text DEFAULT NULL,
  p_budget_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_budget_id uuid;
  v_antes public.pa_budgets%ROWTYPE;
  v_ator uuid := auth.uid();
BEGIN
  IF p_pa_id IS NULL THEN
    RAISE EXCEPTION 'Informe o posto de atendimento da verba.' USING ERRCODE = '22023';
  END IF;

  IF p_budget_id IS NULL THEN
    PERFORM public._trava_pa_da_verba(p_pa_id);

    v_budget_id := gen_random_uuid();

    INSERT INTO public.pa_budgets (id, pa_id, ano, mes, verba_total, limite_alcada, observacoes)
    VALUES (v_budget_id, p_pa_id, p_ano, p_mes, p_verba_total, p_limite_alcada, p_observacoes);

    INSERT INTO public.pa_budget_adjustments
      (pa_budget_id, pa_id, ano, mes, campo, valor_anterior, valor_novo, actor_id, observacoes)
    VALUES
      (v_budget_id, p_pa_id, p_ano, p_mes, 'criacao', NULL, p_verba_total, v_ator, p_observacoes);
  ELSE
    PERFORM public._trava_pa_da_verba(p_pa_id);

    -- Lido antes do UPDATE para a trilha guardar de onde veio. A leitura e
    -- feita como dono porque as policies de SELECT escondem `pa_budgets` de
    -- quem so tem autoridade de escrita — o mesmo motivo do filtro no WHERE.
    SELECT * INTO v_antes FROM public.pa_budgets b
     WHERE b.id = p_budget_id AND b.pa_id = p_pa_id AND b.ano = p_ano AND b.mes = p_mes;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Verba nao encontrada para este posto e competencia.' USING ERRCODE = 'P0002';
    END IF;

    UPDATE public.pa_budgets
       SET verba_total = p_verba_total,
           limite_alcada = p_limite_alcada,
           observacoes = p_observacoes
     WHERE id = p_budget_id
       AND pa_id = p_pa_id
       AND ano = p_ano
       AND mes = p_mes;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Verba nao encontrada para este posto e competencia.' USING ERRCODE = 'P0002';
    END IF;

    -- So registra o que mudou de fato: edicao que reenvia o mesmo valor nao
    -- polui a trilha.
    IF v_antes.verba_total IS DISTINCT FROM p_verba_total THEN
      INSERT INTO public.pa_budget_adjustments
        (pa_budget_id, pa_id, ano, mes, campo, valor_anterior, valor_novo, actor_id, observacoes)
      VALUES (p_budget_id, p_pa_id, p_ano, p_mes, 'verba_total',
              v_antes.verba_total, p_verba_total, v_ator, p_observacoes);
    END IF;

    IF v_antes.limite_alcada IS DISTINCT FROM p_limite_alcada THEN
      INSERT INTO public.pa_budget_adjustments
        (pa_budget_id, pa_id, ano, mes, campo, valor_anterior, valor_novo, actor_id, observacoes)
      VALUES (p_budget_id, p_pa_id, p_ano, p_mes, 'limite_alcada',
              v_antes.limite_alcada, p_limite_alcada, v_ator, p_observacoes);
    END IF;

    IF v_antes.observacoes IS DISTINCT FROM p_observacoes THEN
      INSERT INTO public.pa_budget_adjustments
        (pa_budget_id, pa_id, ano, mes, campo, actor_id, observacoes)
      VALUES (p_budget_id, p_pa_id, p_ano, p_mes, 'observacoes', v_ator, p_observacoes);
    END IF;

    v_budget_id := p_budget_id;
  END IF;

  RETURN v_budget_id;
END;
$$;

REVOKE ALL ON FUNCTION public.salvar_verba_pa(uuid, integer, integer, numeric, numeric, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.salvar_verba_pa(uuid, integer, integer, numeric, numeric, text, uuid) TO authenticated, service_role;
