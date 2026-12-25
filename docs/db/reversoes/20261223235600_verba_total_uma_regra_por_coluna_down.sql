-- Reversao de supabase/migrations/20261223235600_verba_total_uma_regra_por_coluna.sql
-- NAO esta na allowlist de aplicacao (scripts/db/apply-sicoob-migrations.mjs).
-- Rodar manualmente no SQL Editor do Supabase oficial (cfmzkthhgliqelozlmwu),
-- so com decisao do dono. Ver docs/db/reversoes/README.md.
--
-- O QUE A MIGRATION FEZ: removeu CHECKs duplicados/contraditorios de
-- `pa_budgets` e `cooperativa_budgets`, deixando uma regra por coluna e
-- tornando `verba_total = 0` gravavel (com `limite_alcada` 0 ou NULL).
--
-- EFEITO DESTA REVERSAO: verba zero volta a ser recusada nas duas tabelas.
-- ATENCAO: linhas com `verba_total = 0` criadas depois da migration passam a
-- violar o CHECK. O bloco 0 abaixo mostra quais sao ANTES de qualquer ALTER --
-- rode-o primeiro; se devolver linhas, decida (corrigir valor ou apagar linha)
-- antes de seguir, senao o ADD CONSTRAINT falha e nada e revertido.
--
-- BLOCO 0 -- diagnostico (so leitura, rode sempre antes)
SELECT 'pa_budgets' AS tabela, id, pa_id, ano, mes, verba_total, limite_alcada
  FROM public.pa_budgets WHERE verba_total <= 0
UNION ALL
SELECT 'cooperativa_budgets', id, cooperativa_id, ano, mes, verba_total, limite_alcada
  FROM public.cooperativa_budgets WHERE verba_total <= 0;

-- BLOCO 1 -- estancar o efeito principal: verba zero volta a ser recusada.
-- E o unico bloco necessario na maioria dos casos.
ALTER TABLE public.pa_budgets
  ADD CONSTRAINT check_verba_total_positive CHECK ((verba_total > (0)::numeric));
ALTER TABLE public.cooperativa_budgets
  ADD CONSTRAINT check_verba_total_positive CHECK ((verba_total > (0)::numeric));

-- BLOCO 2 -- tirar o DEFAULT 0 das colunas. Sem isso o conflito original volta:
-- um DEFAULT que a propria tabela recusa (era o bug que a migration corrigiu).
ALTER TABLE public.pa_budgets ALTER COLUMN verba_total DROP DEFAULT;
ALTER TABLE public.cooperativa_budgets ALTER COLUMN verba_total DROP DEFAULT;

-- BLOCO 3 -- restaurar os CHECKs redundantes dropados (raramente necessario:
-- cada um tem um equivalente vigente, citado no cabecalho da migration).
-- ALTER TABLE public.pa_budgets
--   ADD CONSTRAINT check_positive_verba_total CHECK ((verba_total >= (0)::numeric)),
--   ADD CONSTRAINT check_limite_alcada_non_negative CHECK ((limite_alcada >= (0)::numeric)),
--   ADD CONSTRAINT check_positive_limite_alcada CHECK ((limite_alcada >= (0)::numeric)),
--   ADD CONSTRAINT check_mes_range CHECK (((mes >= 1) AND (mes <= 12))),
--   ADD CONSTRAINT check_positive_verba_consumida CHECK ((verba_consumida >= (0)::numeric)),
--   ADD CONSTRAINT pa_budgets_verba_consumida_check CHECK ((verba_consumida >= (0)::numeric)),
--   ADD CONSTRAINT check_ano_range CHECK (((ano >= 2000) AND (ano <= 2100)));
-- ALTER TABLE public.cooperativa_budgets
--   ADD CONSTRAINT check_limite_alcada_non_negative CHECK ((limite_alcada >= (0)::numeric)),
--   ADD CONSTRAINT check_mes_range CHECK (((mes >= 1) AND (mes <= 12))),
--   ADD CONSTRAINT check_ano_range CHECK (((ano >= 2000) AND (ano <= 2100)));

-- NAO precisa reverter: `check_limite_alcada_within_budget` nunca foi dropado
-- (ver cabecalho da migration) e os COMMENT ON COLUMN sao texto, sem efeito.
