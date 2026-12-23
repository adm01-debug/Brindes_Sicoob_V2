-- Verba zero era ingravavel: `pa_budgets` e `cooperativa_budgets` carregavam
-- duas regras contraditorias sobre a MESMA coluna --
-- `check_verba_total_positive CHECK (verba_total > 0)` (20260502145450) e
-- `check_positive_verba_total CHECK (verba_total >= 0)` (20260502152103, sete
-- minutos depois) -- mais os checks auto-nomeados `*_verba_total_check (>= 0)`.
-- A regra efetiva era a mais forte (`> 0`), entao:
--   * `verba_total numeric(14,2) DEFAULT 0 NOT NULL` tinha um default que a
--     propria tabela recusava;
--   * a tela de verbas chama `salvar_verba_pa` com
--     `p_verba_total: newBudget.verba_total ?? 0`
--     (`src/pages/admin/sicoob/tabs/BudgetsTab.tsx:428`) e o gestor recebia o
--     erro cru do Postgres ao definir uma competencia com verba zerada.
--
-- Regra adotada: **verba_total >= 0**. Evidencia no repositorio:
--   1. o DEFAULT da coluna e 0 em ambas as tabelas (schema-baseline.sql:13679 e
--      :24499) -- um default que viola o proprio CHECK e erro, nao regra;
--   2. a migration de 20260502152103 (7 min depois da que criou o `> 0`) grava
--      `>= 0` explicitamente para `pa_budgets`, isto e, a intencao mais recente;
--   3. os checks auto-nomeados `pa_budgets_verba_total_check` e
--      `cooperativa_budgets_verba_total_check` tambem sao `>= 0`;
--   4. `salvar_verba_pa` (20261207390000:138-186) repassa o valor sem nenhuma
--      guarda contra zero, e a UI manda zero por default.
-- Competencia com verba zerada e estado legitimo do negocio (PA sem verba no
-- mes); quem bloqueia gasto e o saldo livre
-- `planejado - reservado - comprometido - consumido`, nao o CHECK.
--
-- Nada e adicionado: a migration so remove restricoes redundantes ou
-- contraditorias, deixando uma regra por coluna. Por isso nao ha linha para
-- corrigir antes de aplicar.
--
-- Down (se o dono decidir que verba zero deve ser recusada):
--   ALTER TABLE public.pa_budgets
--     ADD CONSTRAINT check_verba_total_positive CHECK (verba_total > 0);
--   ALTER TABLE public.cooperativa_budgets
--     ADD CONSTRAINT check_verba_total_positive CHECK (verba_total > 0);
--   (e o DEFAULT da coluna precisaria sair de 0 junto, senao o conflito volta)

-- pa_budgets ------------------------------------------------------------------
ALTER TABLE public.pa_budgets
  -- contraditorio com pa_budgets_verba_total_check (>= 0)
  DROP CONSTRAINT IF EXISTS check_verba_total_positive,
  -- duplicata exata de pa_budgets_verba_total_check
  DROP CONSTRAINT IF EXISTS check_positive_verba_total,
  -- duplicatas exatas de pa_budgets_limite_alcada_check
  DROP CONSTRAINT IF EXISTS check_limite_alcada_non_negative,
  DROP CONSTRAINT IF EXISTS check_positive_limite_alcada,
  -- duplicata exata de pa_budgets_mes_check
  DROP CONSTRAINT IF EXISTS check_mes_range,
  -- ja cobertos por pa_budgets_estados_nao_negativos (verba_consumida >= 0)
  DROP CONSTRAINT IF EXISTS check_positive_verba_consumida,
  DROP CONSTRAINT IF EXISTS pa_budgets_verba_consumida_check,
  -- superado por pa_budgets_ano_check (2024..2100, mais restrito)
  DROP CONSTRAINT IF EXISTS check_ano_range;

-- cooperativa_budgets ---------------------------------------------------------
ALTER TABLE public.cooperativa_budgets
  -- contraditorio com cooperativa_budgets_verba_total_check (>= 0)
  DROP CONSTRAINT IF EXISTS check_verba_total_positive,
  -- duplicata exata de cooperativa_budgets_limite_alcada_check
  DROP CONSTRAINT IF EXISTS check_limite_alcada_non_negative,
  -- duplicata exata de cooperativa_budgets_mes_check
  DROP CONSTRAINT IF EXISTS check_mes_range,
  -- superado por cooperativa_budgets_ano_check (2024..2100, mais restrito)
  DROP CONSTRAINT IF EXISTS check_ano_range;

COMMENT ON COLUMN public.pa_budgets.verba_total IS
'Verba do PA na competencia. Zero e valido (PA sem verba no mes); o bloqueio de gasto vem do saldo livre, nao de CHECK.';

COMMENT ON COLUMN public.cooperativa_budgets.verba_total IS
'Teto da cooperativa na competencia. Zero e valido; o bloqueio de gasto vem do saldo livre, nao de CHECK.';

DO $assert$
DECLARE
  v_sobrando text;
BEGIN
  SELECT string_agg(c.conrelid::regclass::text || '.' || c.conname, ', ')
    INTO v_sobrando
  FROM pg_constraint c
  WHERE c.conrelid IN ('public.pa_budgets'::regclass, 'public.cooperativa_budgets'::regclass)
    AND c.contype = 'c'
    AND pg_get_constraintdef(c.oid) ~ 'verba_total > \(0\)';

  IF v_sobrando IS NOT NULL THEN
    RAISE EXCEPTION 'ainda ha CHECK exigindo verba_total > 0: %', v_sobrando;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.pa_budgets'::regclass AND conname = 'pa_budgets_verba_total_check'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.cooperativa_budgets'::regclass
      AND conname = 'cooperativa_budgets_verba_total_check'
  ) THEN
    RAISE EXCEPTION 'a regra verba_total >= 0 precisa continuar existindo nas duas tabelas';
  END IF;
END
$assert$;
