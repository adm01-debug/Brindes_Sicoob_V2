-- SIC-027 — remanejamento de verba entre PAs.
--
-- Medido no repositorio antes desta migration: nao existia RPC, tabela nem tela
-- de transferencia entre PAs (`grep -rn "transfer_verba\|remanej"` em
-- `supabase/migrations` e `supabase/functions`: 0 ocorrencias). A unica mencao
-- e o texto de `src/components/sicoob/orders/OrderBudgetIntelligence.tsx`
-- ("... excede o saldo. Sera necessaria aprovacao da Singular ou
-- remanejamento."), que nao oferecia nenhuma acao. Resultado real: um PA sem
-- saldo travava o pedido mesmo com outro PA da mesma Singular com sobra.
--
-- Desenho:
--  * O remanejamento e uma EDICAO DAS DUAS VERBAS, nao um valor virtual a
--    parte. `verba_total`/`verba_planejada` do PA de origem diminui e o do PA de
--    destino aumenta no mesmo ato; assim o teto da cooperativa
--    (`_trava_competencia_da_cooperativa`) continua valendo e nenhuma soma fecha
--    errada. Nenhuma coluna nova em `pa_budgets` e necessaria.
--  * O saldo livre e o mesmo que a tela mostra (`src/hooks/usePaBudget.ts`):
--    planejado - reservado - comprometido - consumido. Transferir so o que
--    esta livre impede que um pedido ja reservado fique sem lastro.
--  * A trilha nasce no trigger `registrar_ajuste_verba_pa` (SIC-021): cada
--    UPDATE em `pa_budgets.verba_total` ja grava actor, valor anterior e novo.
--    `sis027_remanejamentos` guarda a operacao como um todo (origem, destino,
--    valor, quem autorizou e por que), ligada aos dois lancamentos por
--    `origem_adjustment_id`/`destino_adjustment_id`.
--  * Nao existe caminho de escrita direta: a tabela e so leitura para
--    `authenticated`, e a unica porta e a RPC `remanejar_verba_pa`.
--  * Alcada: gerente do PA de origem, gerente do PA de destino ou admin, sempre
--    dentro da propria cooperativa (os dois PAs tem de ser da mesma Singular).
--    Gestor de compras NAO entra: ele ja edita verba direto em `salvar_verba_pa`
--    e o remanejamento existe justamente para o nivel do PA resolver sem ele.

-- ===========================================================================
-- 1. Trilha da operacao
-- ===========================================================================
CREATE TABLE IF NOT EXISTS public.sis027_remanejamentos (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cooperativa_id         UUID NOT NULL REFERENCES public.cooperativas(id) ON DELETE RESTRICT,
  ano                    INT NOT NULL,
  mes                    INT NOT NULL,
  origem_pa_id           UUID NOT NULL REFERENCES public.postos_atendimento(id) ON DELETE RESTRICT,
  destino_pa_id          UUID NOT NULL REFERENCES public.postos_atendimento(id) ON DELETE RESTRICT,
  valor                  NUMERIC(14,2) NOT NULL,
  -- Saldo livre dos dois lados ANTES da operacao: e o que prova que a origem
  -- tinha lastro e que o destino estava realmente sem verba.
  saldo_origem_antes     NUMERIC(14,2) NOT NULL,
  saldo_destino_antes    NUMERIC(14,2) NOT NULL,
  motivo                 TEXT NOT NULL,
  actor_id               UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  origem_adjustment_id   UUID REFERENCES public.pa_budget_adjustments(id) ON DELETE SET NULL,
  destino_adjustment_id  UUID REFERENCES public.pa_budget_adjustments(id) ON DELETE SET NULL,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT sis027_valor_positivo CHECK (valor > 0),
  CONSTRAINT sis027_pas_distintos CHECK (origem_pa_id <> destino_pa_id),
  CONSTRAINT sis027_competencia_valida CHECK (mes BETWEEN 1 AND 12 AND ano BETWEEN 2024 AND 2100),
  CONSTRAINT sis027_motivo_preenchido CHECK (length(btrim(motivo)) >= 10)
);

CREATE INDEX IF NOT EXISTS idx_sis027_coop_competencia
  ON public.sis027_remanejamentos(cooperativa_id, ano, mes, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sis027_origem
  ON public.sis027_remanejamentos(origem_pa_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sis027_destino
  ON public.sis027_remanejamentos(destino_pa_id, created_at DESC);

ALTER TABLE public.sis027_remanejamentos ENABLE ROW LEVEL SECURITY;

-- Le quem ja pode ver as verbas envolvidas (mesma regra de `pa_budgets`:
-- `user_can_access_pa` cobre o PA do proprio usuario, o da cooperativa para
-- gestor e qualquer PA para admin).
DROP POLICY IF EXISTS sis027_remanejamentos_select ON public.sis027_remanejamentos;
CREATE POLICY sis027_remanejamentos_select ON public.sis027_remanejamentos
  FOR SELECT TO authenticated
USING (
  public.user_can_access_pa(origem_pa_id)
  OR public.user_can_access_pa(destino_pa_id)
);

DROP POLICY IF EXISTS sis027_remanejamentos_anon_deny ON public.sis027_remanejamentos;
CREATE POLICY sis027_remanejamentos_anon_deny ON public.sis027_remanejamentos
  FOR ALL TO anon USING (false) WITH CHECK (false);

REVOKE ALL ON TABLE public.sis027_remanejamentos FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.sis027_remanejamentos TO authenticated, service_role;
GRANT INSERT ON TABLE public.sis027_remanejamentos TO service_role;

-- ===========================================================================
-- 2. Saldo livre do PA na competencia (mesma conta de `usePaBudget.ts`)
-- ===========================================================================
CREATE OR REPLACE FUNCTION public._sis027_saldo_livre_pa(
  p_pa_id uuid,
  p_ano integer,
  p_mes integer,
  p_excluir_budget_id uuid DEFAULT NULL
)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
  SELECT COALESCE(
    SUM(
      b.verba_planejada
      - COALESCE(b.verba_reservada, 0)
      - COALESCE(b.verba_comprometida, 0)
      - COALESCE(b.verba_consumida, 0)
    ),
    0
  )::numeric(14,2)
    FROM public.pa_budgets b
   WHERE b.pa_id = p_pa_id
     AND b.ano = p_ano
     AND b.mes = p_mes
     AND (p_excluir_budget_id IS NULL OR b.id <> p_excluir_budget_id);
$fn$;

REVOKE ALL ON FUNCTION public._sis027_saldo_livre_pa(uuid, integer, integer, uuid) FROM PUBLIC, anon, authenticated;

-- ===========================================================================
-- 3. RPC de remanejamento
-- ===========================================================================
CREATE OR REPLACE FUNCTION public.remanejar_verba_pa(
  p_origem_pa_id uuid,
  p_destino_pa_id uuid,
  p_ano integer,
  p_mes integer,
  p_valor numeric,
  p_motivo text
)
RETURNS uuid
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
DECLARE
  v_ator          uuid := auth.uid();
  v_origem        public.postos_atendimento%ROWTYPE;
  v_destino       public.postos_atendimento%ROWTYPE;
  v_origem_budget public.pa_budgets%ROWTYPE;
  v_destino_budget public.pa_budgets%ROWTYPE;
  v_saldo_origem  numeric(14,2);
  v_saldo_destino numeric(14,2);
  v_rem_id        uuid := gen_random_uuid();
  v_ajuste_origem uuid;
  v_ajuste_destino uuid;
BEGIN
  IF v_ator IS NULL THEN
    RAISE EXCEPTION 'Remanejamento exige usuario autenticado.' USING ERRCODE = '42501';
  END IF;
  IF p_valor IS NULL OR p_valor <= 0 THEN
    RAISE EXCEPTION 'O valor do remanejamento deve ser maior que zero.' USING ERRCODE = '22023';
  END IF;
  IF p_motivo IS NULL OR length(btrim(p_motivo)) < 10 THEN
    RAISE EXCEPTION 'Descreva o motivo do remanejamento (minimo 10 caracteres).' USING ERRCODE = '22023';
  END IF;
  IF p_origem_pa_id IS NULL OR p_destino_pa_id IS NULL OR p_origem_pa_id = p_destino_pa_id THEN
    RAISE EXCEPTION 'Origem e destino devem ser postos de atendimento diferentes.' USING ERRCODE = '22023';
  END IF;
  IF p_mes IS NULL OR p_mes NOT BETWEEN 1 AND 12 OR p_ano IS NULL OR p_ano NOT BETWEEN 2024 AND 2100 THEN
    RAISE EXCEPTION 'Competencia invalida.' USING ERRCODE = '22023';
  END IF;

  -- Trava os dois PAs em ordem estavel de id: duas transferencias cruzadas
  -- simultaneas (A->B e B->A) nao se travam em deadlock.
  PERFORM 1 FROM public.postos_atendimento
   WHERE id IN (p_origem_pa_id, p_destino_pa_id)
   ORDER BY id
     FOR SHARE;

  SELECT * INTO v_origem  FROM public.postos_atendimento WHERE id = p_origem_pa_id;
  SELECT * INTO v_destino FROM public.postos_atendimento WHERE id = p_destino_pa_id;

  IF v_origem.id IS NULL OR v_destino.id IS NULL THEN
    RAISE EXCEPTION 'Posto de atendimento nao encontrado.' USING ERRCODE = 'P0002';
  END IF;
  IF v_origem.cooperativa_id <> v_destino.cooperativa_id THEN
    -- Sem isto, o remanejamento seria a porta para mover verba de uma
    -- cooperativa para outra sem o teto da Singular ser conferido.
    RAISE EXCEPTION 'Origem e destino pertencem a cooperativas diferentes.' USING ERRCODE = '22023';
  END IF;
  IF NOT v_origem.is_active OR NOT v_destino.is_active THEN
    RAISE EXCEPTION 'Posto de atendimento inativo nao recebe nem cede verba.' USING ERRCODE = '22023';
  END IF;

  IF NOT (
    public.is_admin()
    OR (public.is_gerente_pa()
        AND (public.user_can_access_pa(p_origem_pa_id) OR public.user_can_access_pa(p_destino_pa_id)))
  ) THEN
    RAISE EXCEPTION 'Sem permissao para remanejar verba entre estes postos.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_origem_budget FROM public.pa_budgets
   WHERE pa_id = p_origem_pa_id AND ano = p_ano AND mes = p_mes FOR UPDATE;
  IF v_origem_budget.id IS NULL THEN
    RAISE EXCEPTION 'O posto de origem nao tem verba cadastrada nesta competencia.' USING ERRCODE = 'P0002';
  END IF;
  IF v_origem_budget.fechada_em IS NOT NULL THEN
    RAISE EXCEPTION 'A verba do posto de origem esta fechada nesta competencia.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_destino_budget FROM public.pa_budgets
   WHERE pa_id = p_destino_pa_id AND ano = p_ano AND mes = p_mes FOR UPDATE;
  IF v_destino_budget.id IS NULL THEN
    RAISE EXCEPTION 'O posto de destino nao tem verba cadastrada nesta competencia.' USING ERRCODE = 'P0002';
  END IF;
  IF v_destino_budget.fechada_em IS NOT NULL THEN
    RAISE EXCEPTION 'A verba do posto de destino esta fechada nesta competencia.' USING ERRCODE = '22023';
  END IF;

  v_saldo_origem  := public._sis027_saldo_livre_pa(p_origem_pa_id, p_ano, p_mes, NULL);
  v_saldo_destino := public._sis027_saldo_livre_pa(p_destino_pa_id, p_ano, p_mes, NULL);

  IF p_valor > v_saldo_origem THEN
    RAISE EXCEPTION 'O posto de origem nao tem saldo livre suficiente: disponivel %, pedido %.',
      v_saldo_origem, p_valor USING ERRCODE = '22023';
  END IF;

  -- O UPDATE dispara `trg_sync_pa_budget_planejada` (mantem verba_total e
  -- verba_planejada iguais) e `trg_registrar_ajuste_verba_pa_upd` (grava a
  -- trilha com o ator). As policies de `pa_budgets` valem porque o ator e
  -- gerente/admin; o teto da cooperativa continua sendo cobrado pelo trigger
  -- de competencia, e a soma nao muda porque o total transferido sai de um e
  -- entra no outro com o mesmo valor.
  UPDATE public.pa_budgets
     SET verba_total = verba_total - p_valor,
         verba_planejada = verba_planejada - p_valor,
         observacoes = concat_ws(' | ', observacoes,
           format('SIC-027: %s de verba remanejada para %s (%s/%s) — %s',
                  to_char(p_valor, 'FM999G999G990D00'), v_destino.codigo, lpad(p_mes::text, 2, '0'), p_ano, btrim(p_motivo)))
   WHERE id = v_origem_budget.id;

  UPDATE public.pa_budgets
     SET verba_total = verba_total + p_valor,
         verba_planejada = verba_planejada + p_valor,
         observacoes = concat_ws(' | ', observacoes,
           format('SIC-027: %s de verba remanejada de %s (%s/%s) — %s',
                  to_char(p_valor, 'FM999G999G990D00'), v_origem.codigo, lpad(p_mes::text, 2, '0'), p_ano, btrim(p_motivo)))
   WHERE id = v_destino_budget.id;

  SELECT a.id INTO v_ajuste_origem FROM public.pa_budget_adjustments a
   WHERE a.pa_budget_id = v_origem_budget.id AND a.campo = 'verba_total'
   ORDER BY a.created_at DESC LIMIT 1;
  SELECT a.id INTO v_ajuste_destino FROM public.pa_budget_adjustments a
   WHERE a.pa_budget_id = v_destino_budget.id AND a.campo = 'verba_total'
   ORDER BY a.created_at DESC LIMIT 1;

  INSERT INTO public.sis027_remanejamentos (
    id, cooperativa_id, ano, mes, origem_pa_id, destino_pa_id, valor,
    saldo_origem_antes, saldo_destino_antes, motivo, actor_id,
    origem_adjustment_id, destino_adjustment_id
  ) VALUES (
    v_rem_id, v_origem.cooperativa_id, p_ano, p_mes, p_origem_pa_id, p_destino_pa_id, p_valor,
    v_saldo_origem, v_saldo_destino, btrim(p_motivo), v_ator,
    v_ajuste_origem, v_ajuste_destino
  );

  RETURN v_rem_id;
END;
$fn$;

REVOKE ALL ON FUNCTION public.remanejar_verba_pa(uuid, uuid, integer, integer, numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.remanejar_verba_pa(uuid, uuid, integer, integer, numeric, text) TO authenticated, service_role;
