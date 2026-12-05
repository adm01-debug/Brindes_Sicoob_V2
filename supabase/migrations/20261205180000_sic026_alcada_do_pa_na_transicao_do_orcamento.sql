-- SIC-026: a alçada do PA precisa valer no servidor também na etapa de
-- orçamento. Antes, só o navegador (`src/hooks/useQuoteBuilderState.ts:224-265`)
-- comparava o total com `pa_budgets.limite_alcada`; um cliente que não a
-- executasse mandava o orçamento acima da alçada para a Singular, que aprovava
-- e só descobria o excesso na confirmação do pedido (23514). Este gatilho fecha
-- o caminho na transição para `pending`/`pending_singular_approval`.

CREATE OR REPLACE FUNCTION public.tg_quote_respects_pa_alcada()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_limite numeric;
BEGIN
  IF NEW.pa_id IS NULL
     OR NEW.status::text NOT IN ('pending', 'pending_singular_approval')
     OR OLD.status::text IN ('pending', 'pending_singular_approval') THEN
    RETURN NEW;
  END IF;

  SELECT b.limite_alcada INTO v_limite
    FROM public.pa_budgets b
   WHERE b.pa_id = NEW.pa_id
     AND b.ano = EXTRACT(YEAR FROM COALESCE(NEW.created_at, now()))::integer
     AND b.mes = EXTRACT(MONTH FROM COALESCE(NEW.created_at, now()))::integer;

  IF v_limite IS NULL THEN
    RETURN NEW;
  END IF;

  IF COALESCE(NEW.total, 0) > v_limite THEN
    RAISE EXCEPTION USING
      ERRCODE = '23514',
      MESSAGE = format(
        'O orçamento (R$ %s) excede a alçada do PA (R$ %s); peça aumento de alçada antes de enviar.',
        to_char(COALESCE(NEW.total, 0), 'FM999G999G990D00'),
        to_char(v_limite, 'FM999G999G990D00')
      );
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.tg_quote_respects_pa_alcada() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tg_quote_respects_pa_alcada() TO authenticated;

DROP TRIGGER IF EXISTS trg_quote_respects_pa_alcada ON public.quotes;
CREATE TRIGGER trg_quote_respects_pa_alcada
BEFORE INSERT OR UPDATE OF status, total, pa_id ON public.quotes
FOR EACH ROW
EXECUTE FUNCTION public.tg_quote_respects_pa_alcada();

COMMENT ON FUNCTION public.tg_quote_respects_pa_alcada() IS
  'SIC-026: recusa enviar para aprovação orçamento do PA acima de pa_budgets.limite_alcada do mês.';

-- Preflight: o gatilho precisa existir e a função precisa recusar de verdade.
DO $preflight$
DECLARE
  v_ok boolean;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
     WHERE tgname = 'trg_quote_respects_pa_alcada'
       AND tgrelid = 'public.quotes'::regclass
  ) THEN
    RAISE EXCEPTION 'preflight: gatilho trg_quote_respects_pa_alcada ausente';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc
     WHERE proname = 'tg_quote_respects_pa_alcada' AND pronamespace = 'public'::regnamespace
  ) THEN
    RAISE EXCEPTION 'preflight: função tg_quote_respects_pa_alcada ausente';
  END IF;
  SELECT EXISTS (
    SELECT 1 FROM pg_proc
     WHERE proname = 'tg_quote_respects_pa_alcada' AND pronamespace = 'public'::regnamespace
       AND prosrc LIKE '%23514%'
  ) INTO v_ok;
  IF NOT v_ok THEN
    RAISE EXCEPTION 'preflight: função de alçada não recusa com 23514';
  END IF;
END;
$preflight$;
