-- Republicacao de 20261202160000_verba_pa_sem_autoatualizacao_e_trilha_do_ajuste.sql.
-- A RPC salvar_verba_pa e SECURITY INVOKER; authenticated nao tem INSERT em pa_budget_adjustments, entao gravar a trilha
-- de dentro dela dava 42501 em toda criacao/edicao de verba (preflight de 09/12/2026 contra producao).
-- A trilha passa para trigger SECURITY DEFINER.
-- Migration mesclada e imutavel: a original sai da allowlist e esta versao entra no mesmo lugar.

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
-- nasce no trigger `registrar_ajuste_verba_pa`.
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
-- SIC-021 (parte 2) — a trilha do ajuste nasce em trigger, nao na RPC.
-- `salvar_verba_pa` e SECURITY INVOKER (roda como authenticated) e `authenticated` nao tem
-- INSERT em `pa_budget_adjustments`: gravar a trilha de dentro da RPC daria 42501 em toda
-- criacao/edicao de verba. O trigger SECURITY DEFINER abaixo grava com o ator real
-- (`auth.uid()`), cobre qualquer escritor de `pa_budgets` e nao e chamavel como RPC.
CREATE OR REPLACE FUNCTION public.registrar_ajuste_verba_pa()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
DECLARE
  v_ator uuid := auth.uid();
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.pa_budget_adjustments
      (pa_budget_id, pa_id, ano, mes, campo, valor_anterior, valor_novo, actor_id, observacoes)
    VALUES (NEW.id, NEW.pa_id, NEW.ano, NEW.mes, 'criacao', NULL, NEW.verba_total, v_ator, NEW.observacoes);
    RETURN NEW;
  END IF;

  -- So registra o que mudou de fato: edicao que reenvia o mesmo valor nao polui a trilha.
  IF OLD.verba_total IS DISTINCT FROM NEW.verba_total THEN
    INSERT INTO public.pa_budget_adjustments
      (pa_budget_id, pa_id, ano, mes, campo, valor_anterior, valor_novo, actor_id, observacoes)
    VALUES (NEW.id, NEW.pa_id, NEW.ano, NEW.mes, 'verba_total', OLD.verba_total, NEW.verba_total, v_ator, NEW.observacoes);
  END IF;

  IF OLD.limite_alcada IS DISTINCT FROM NEW.limite_alcada THEN
    INSERT INTO public.pa_budget_adjustments
      (pa_budget_id, pa_id, ano, mes, campo, valor_anterior, valor_novo, actor_id, observacoes)
    VALUES (NEW.id, NEW.pa_id, NEW.ano, NEW.mes, 'limite_alcada', OLD.limite_alcada, NEW.limite_alcada, v_ator, NEW.observacoes);
  END IF;

  IF OLD.observacoes IS DISTINCT FROM NEW.observacoes THEN
    INSERT INTO public.pa_budget_adjustments
      (pa_budget_id, pa_id, ano, mes, campo, actor_id, observacoes)
    VALUES (NEW.id, NEW.pa_id, NEW.ano, NEW.mes, 'observacoes', v_ator, NEW.observacoes);
  END IF;

  RETURN NEW;
END
$fn$;

REVOKE ALL ON FUNCTION public.registrar_ajuste_verba_pa() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_registrar_ajuste_verba_pa_ins ON public.pa_budgets;
CREATE TRIGGER trg_registrar_ajuste_verba_pa_ins
  AFTER INSERT ON public.pa_budgets
  FOR EACH ROW EXECUTE FUNCTION public.registrar_ajuste_verba_pa();

DROP TRIGGER IF EXISTS trg_registrar_ajuste_verba_pa_upd ON public.pa_budgets;
CREATE TRIGGER trg_registrar_ajuste_verba_pa_upd
  AFTER UPDATE OF verba_total, limite_alcada, observacoes ON public.pa_budgets
  FOR EACH ROW EXECUTE FUNCTION public.registrar_ajuste_verba_pa();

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
BEGIN
  IF p_pa_id IS NULL THEN
    RAISE EXCEPTION 'Informe o posto de atendimento da verba.' USING ERRCODE = '22023';
  END IF;

  PERFORM public._trava_pa_da_verba(p_pa_id);

  IF p_budget_id IS NULL THEN
    v_budget_id := gen_random_uuid();

    INSERT INTO public.pa_budgets (id, pa_id, ano, mes, verba_total, limite_alcada, observacoes)
    VALUES (v_budget_id, p_pa_id, p_ano, p_mes, p_verba_total, p_limite_alcada, p_observacoes);
  ELSE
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

    v_budget_id := p_budget_id;
  END IF;

  RETURN v_budget_id;
END;
$$;

REVOKE ALL ON FUNCTION public.salvar_verba_pa(uuid, integer, integer, numeric, numeric, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.salvar_verba_pa(uuid, integer, integer, numeric, numeric, text, uuid) TO authenticated, service_role;
