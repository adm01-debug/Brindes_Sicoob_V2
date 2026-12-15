-- SIC-026 — consolida a alcada do orcamento em um unico gatilho.
--
-- O item foi implementado duas vezes por agentes/migrations diferentes e as duas
-- versoes chegaram a producao, disparando na mesma linha de `public.quotes`:
--   * 20261205180000 criou `trg_quote_respects_pa_alcada` (funcao
--     `tg_quote_respects_pa_alcada`, SECURITY DEFINER, PA por `quotes.pa_id`);
--   * 20261213010000 criou `zzzz_quote_respects_pa_alcada` (funcao
--     `quote_respects_pa_alcada`, SECURITY INVOKER, PA pelo vendedor).
--
-- As duas nao sao equivalentes, e o gatilho antigo e estritamente pior:
--   * ele so valida a ENTRADA no fluxo comercial (`OLD.status NOT IN (...)`) e
--     por isso deixa passar o aumento de valor de orcamento ja enviado — o furo
--     que a versao de 2026-12-13 existe para fechar;
--   * nao tem bypass para `service_role`/`postgres`, entao migrations, seeds e
--     reprocessamentos morrem com 23514 ao gravar orcamento acima da alcada;
--   * resolve o PA por `quotes.pa_id` enquanto a versao nova usa o PA do vendedor,
--     que e a fonte do front (`useQuoteBuilderState.validateTransactionLimit`):
--     com os dois gatilhos ativos, a mensagem de erro que o usuario ve depende da
--     ordem alfabetica dos nomes.
--
-- Medido em producao em 2026-12-13: `public.quotes` tem 0 linhas e 0 orcamentos
-- com `pa_id` divergente do PA do vendedor. Remover o gatilho antigo nao
-- reinterpreta nenhum dado existente.
--
-- O gatilho remanescente (`zzzz_quote_respects_pa_alcada`) fica sendo o ultimo a
-- rodar, depois de `zzz_guard_quote_price_attestation`, para validar a alcada
-- sobre o valor ja atestado.

DROP TRIGGER IF EXISTS trg_quote_respects_pa_alcada ON public.quotes;
DROP FUNCTION IF EXISTS public.tg_quote_respects_pa_alcada();

-- Preflight: precisa sobrar exatamente um gatilho de alcada em `quotes`, e a
-- funcao dele precisa recusar com 23514 e cobrir aumento de valor de orcamento
-- ja enviado (a regra que o gatilho removido nao tinha).
DO $preflight$
DECLARE
  v_gatilhos text[];
  v_def text;
BEGIN
  SELECT array_agg(t.tgname ORDER BY t.tgname) INTO v_gatilhos
    FROM pg_trigger t
   WHERE t.tgrelid = 'public.quotes'::regclass
     AND NOT t.tgisinternal
     AND t.tgname LIKE '%quote_respects_pa_alcada';

  IF v_gatilhos IS DISTINCT FROM ARRAY['zzzz_quote_respects_pa_alcada'] THEN
    RAISE EXCEPTION 'preflight: esperado um unico gatilho de alcada em quotes (zzzz_quote_respects_pa_alcada), encontrado %',
      COALESCE(v_gatilhos::text, 'nenhum');
  END IF;

  IF to_regprocedure('public.tg_quote_respects_pa_alcada()') IS NOT NULL THEN
    RAISE EXCEPTION 'preflight: funcao legada tg_quote_respects_pa_alcada ainda existe';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_trigger
     WHERE tgrelid = 'public.quotes'::regclass
       AND tgname = 'trg_quote_respects_pa_alcada'
  ) THEN
    RAISE EXCEPTION 'preflight: gatilho legado trg_quote_respects_pa_alcada ainda existe';
  END IF;

  SELECT pg_get_triggerdef(t.oid) INTO v_def
    FROM pg_trigger t
   WHERE t.tgrelid = 'public.quotes'::regclass
     AND t.tgname = 'zzzz_quote_respects_pa_alcada';
  IF v_def IS NULL OR v_def NOT LIKE '%BEFORE INSERT OR UPDATE OF total, status%' THEN
    RAISE EXCEPTION 'preflight: definicao inesperada do gatilho remanescente: %', COALESCE(v_def, 'ausente');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_proc
     WHERE proname = 'quote_respects_pa_alcada'
       AND pronamespace = 'public'::regnamespace
       AND prosrc LIKE '%IS DISTINCT FROM OLD.total%'
       AND prosrc LIKE '%23514%'
  ) THEN
    RAISE EXCEPTION 'preflight: quote_respects_pa_alcada nao cobre aumento de valor nem recusa com 23514';
  END IF;
END;
$preflight$;
