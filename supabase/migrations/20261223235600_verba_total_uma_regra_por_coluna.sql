-- Verba zero era ingravavel: `pa_budgets` e `cooperativa_budgets` carregavam
-- duas regras contraditorias sobre a MESMA coluna --
-- `check_verba_total_positive CHECK (verba_total > 0)` (20260502145450) e
-- `check_positive_verba_total CHECK (verba_total >= 0)` (20260502152103, sete
-- minutos depois) -- mais os checks auto-nomeados `*_verba_total_check (>= 0)`.
-- A regra efetiva era a mais forte (`> 0`), entao `verba_total numeric(14,2)
-- DEFAULT 0 NOT NULL` tinha um default que a propria tabela recusava.
--
-- ONDE O ERRO APARECE (medido no codigo, nao suposto)
--   * `/admin/verbas` (`src/routes/config/admin.ts:87`): o formulario nasce com
--     `verba_total: 0` (`src/pages/admin/AdminVerbasPage.tsx:54`), o campo e um
--     `<input type="number">` solto (`:595`) e `handleSave` (`:169-193`) chama
--     `salvar_verba_pa` com `formData.verba_total ?? 0` (`:179`) SEM nenhuma
--     guarda contra zero. Salvar com o campo em branco/zerado bate no CHECK e o
--     `catch` (`:190-192`) devolve so `toast.error("Erro ao salvar verba")` --
--     o gestor ve uma falha sem motivo, nao o motivo cru.
--   * CORRECAO DO QUE ESTA PR AFIRMAVA ANTES: `BudgetsTab.tsx:428` NAO produz
--     esse erro. O submit da mesma tela recusa antes, no cliente, com mensagem
--     propria -- `if (amount <= 0) setValidationError("O valor da verba deve
--     ser maior que zero")` (`src/pages/admin/sicoob/tabs/BudgetsTab.tsx:
--     501-504`). O `?? 0` da linha 428 e so fallback de tipo, inalcancavel ali.
--
-- Regra adotada: **verba_total >= 0**. Evidencia no repositorio:
--   1. o DEFAULT da coluna e 0 em ambas as tabelas (schema-baseline.sql:13682 e
--      :24490) -- um default que viola o proprio CHECK e erro, nao regra;
--   2. a migration de 20260502152103 (7 min depois da que criou o `> 0`) grava
--      `>= 0` explicitamente para `pa_budgets`, isto e, a intencao mais recente;
--   3. os checks auto-nomeados `pa_budgets_verba_total_check` e
--      `cooperativa_budgets_verba_total_check` tambem sao `>= 0`.
--
-- QUEM DE FATO BLOQUEIA GASTO ACIMA DA VERBA (medido no schema-baseline)
--   * `public.pa_budget_apply_state()` -- schema-baseline.sql:13821-13833:
--     `v_pendente := verba_planejada - verba_reservada - verba_comprometida
--      - verba_consumida + <posicao atual>` e, se o pedido nao cabe,
--     `RAISE EXCEPTION 'Saldo insuficiente na competencia %/%'`. E este o
--     bloqueio real, e ele le `verba_planejada`.
--   * `verba_planejada` e `verba_total` sao a MESMA grandeza: o gatilho
--     `trg_sync_pa_budget_planejada` (schema-baseline.sql:38639, funcao
--     `tg_sync_pa_budget_planejada` :21926-21945) espelha uma na outra em todo
--     INSERT/UPDATE, terminando em `NEW.verba_total := NEW.verba_planejada`.
--     Verba zero => saldo livre zero => nenhum pedido entra no ciclo.
--   * `check_order_constraints_trigger()` (schema-baseline.sql:3211-3240)
--     compara `verba_consumida + total_amount > verba_total`, mas NAO esta
--     ligado a nenhuma tabela (nenhum `CREATE TRIGGER` o referencia no
--     baseline): e codigo morto e nao bloqueia nada hoje.
--   * O CHECK `verba_total > 0` nunca participou dessas contas: ele so recusava
--     a linha de verba, nao o gasto.
--
-- EFEITO DE NEGOCIO (o dono decide; nao e mudanca inocua)
--   Antes: nao existia competencia com verba zero -- um PA sem verba no mes
--   simplesmente nao tinha linha, e o pedido morria em "Pedido % nao possui
--   verba configurada para a competencia" (schema-baseline.sql:13753).
--   Depois: passa a ser possivel registrar explicitamente "este PA tem zero
--   neste mes", e o pedido morre em "Saldo insuficiente ... disponivel 0".
--   Os dois caminhos BLOQUEIAM; nenhum centavo novo e liberado. O que muda e
--   que o estado "zero" vira registravel e auditavel (entra no historico por
--   `pa_budget_adjustments`, schema-baseline.sql:16609-16619) em vez de ser so
--   ausencia de linha. Se a regra do negocio for "verba zero nao se cadastra,
--   apaga-se a linha", entao a correcao certa e a oposta: tirar o DEFAULT 0 e
--   por a guarda em `/admin/verbas`. Esta PR fica aberta para essa decisao.
--
-- ATE ONDE A VERBA ZERO DESTRAVA (decidido lendo o codigo, nao por gosto)
--   Continua de pe `check_limite_alcada_within_budget CHECK (limite_alcada <=
--   verba_total)` -- schema-baseline.sql:13696 (`pa_budgets`) e :24497
--   (`cooperativa_budgets`). Portanto, depois desta migration, **verba zero so
--   e gravavel quando `limite_alcada` for 0 ou NULL** (CHECK aceita a linha
--   quando a expressao da NULL, e a coluna e nullable). Esse e o estado natural
--   de um PA sem verba no mes e e o estado em que o formulario de
--   `/admin/verbas` nasce (`limite_alcada: 0`, AdminVerbasPage.tsx:55). Com
--   alcada > 0 a linha continua recusada -- de proposito, e nao por descuido.
--   Esta migration NAO promete verba zero com alcada positiva.
--
--   Por que NAO dropar esse CHECK junto (as duas rotas foram lidas):
--   1. `limite_alcada` nao autoriza gasto: e o teto ABAIXO do qual o pedido se
--      confirma SEM aprovacao formal -- schema-baseline.sql:4495-4501
--      (`confirm_sicoob_order_within_alcada`), :14365-14372 (preparo),
--      :17866-17874 (solicitacao de aprovacao) e, no orcamento, :15043-15050 e
--      :21764-21780. Sem o CHECK daria para configurar alcada 5.000 num PA de
--      verba 0: o pedido de 5.000 passaria pelo crivo da alcada (o gasto ainda
--      morreria em `pa_budget_apply_state()`, schema-baseline.sql:13821-13833,
--      mas o controle de aprovacao teria sido afrouxado de graca).
--   2. Nenhum caminho do codigo cria alcada acima da verba: a unica criacao
--      automatica grava `limite_alcada := verba_total` (schema-baseline.sql:
--      6189) e a outra tela de verbas ja recusa no cliente com "O limite de
--      alcada nao pode ser maior que a verba total"
--      (src/pages/admin/sicoob/tabs/BudgetsTab.tsx:510-513).
--   Dropar o CHECK deixaria o banco mais frouxo que a propria UI que escreve
--   nele. O assert no fim desta migration exige que ele continue existindo.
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
  -- Nao sao copia textual de pa_budgets_limite_alcada_check (que tem
  -- `limite_alcada IS NULL OR ...`), mas tem efeito identico: em CHECK o
  -- Postgres aceita a linha quando a expressao da NULL, e `limite_alcada` e
  -- nullable (schema-baseline.sql:13684). As duas entre si sao copia textual.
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
  -- mesmo efeito de cooperativa_budgets_limite_alcada_check: o texto difere
  -- (`IS NULL OR`), mas CHECK aceita a linha quando a expressao da NULL e
  -- `limite_alcada` e nullable (schema-baseline.sql:24491)
  DROP CONSTRAINT IF EXISTS check_limite_alcada_non_negative,
  -- duplicata exata de cooperativa_budgets_mes_check
  DROP CONSTRAINT IF EXISTS check_mes_range,
  -- superado por cooperativa_budgets_ano_check (2024..2100, mais restrito)
  DROP CONSTRAINT IF EXISTS check_ano_range;

COMMENT ON COLUMN public.pa_budgets.verba_total IS
'Verba do PA na competencia. Zero e valido (PA sem verba no mes), desde que limite_alcada seja 0 ou NULL: check_limite_alcada_within_budget (limite_alcada <= verba_total) continua valendo e e proposital. O bloqueio de gasto e pa_budget_apply_state(), que compara o pedido com verba_planejada - reservada - comprometida - consumida; verba_planejada e espelho desta coluna (trg_sync_pa_budget_planejada). O CHECK nunca bloqueou gasto.';

COMMENT ON COLUMN public.cooperativa_budgets.verba_total IS
'Teto da cooperativa na competencia. Zero e valido, desde que limite_alcada seja 0 ou NULL (check_limite_alcada_within_budget segue em vigor). O teto e cobrado na distribuicao para os PAs (tg_cooperativa_budget_not_below_distributed), nao por este CHECK.';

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

  -- O limite da alcada pela verba e mantido de proposito (ver cabecalho):
  -- verba zero convive com alcada 0/NULL, nunca com alcada positiva.
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.pa_budgets'::regclass
      AND conname = 'check_limite_alcada_within_budget'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.cooperativa_budgets'::regclass
      AND conname = 'check_limite_alcada_within_budget'
  ) THEN
    RAISE EXCEPTION 'check_limite_alcada_within_budget precisa continuar existindo nas duas tabelas';
  END IF;
END
$assert$;
