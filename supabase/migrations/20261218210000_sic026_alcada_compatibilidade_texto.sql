-- SIC-026 — a alçada do orçamento não dispara em produção.
--
-- `20261213010000` criou `public.quote_respects_pa_alcada()` comparando
-- `NEW.status`/`OLD.status` com um `constant quote_status[]`. Em produção,
-- porém, `public.quotes.status` é `text` com CHECK
-- (`20260927110050_quote_status_enum_compatibility.sql`), e `text = quote_status`
-- não tem operador: qualquer INSERT ou UPDATE que chegue ao corpo do gatilho
-- morre com `operator does not exist: text = quote_status` (42883) antes de
-- avaliar alçada. O gatilho existe, mas nunca aplica a regra — e o orçamento não
-- consegue nem ser gravado.
--
-- Medido em produção em 2026-12-18: `public.quotes` tem 0 linhas, logo o defeito
-- nunca apareceu em dado real; `pg_get_functiondef` confirma o `quote_status[]`
-- e `information_schema` confirma `status text`.
--
-- A correção troca o array para `text[]` e compara `NEW.status::text` /
-- `OLD.status::text`, o que funciona tanto com coluna `text` quanto com o enum
-- legado. Nenhuma outra regra muda.

CREATE OR REPLACE FUNCTION public.quote_respects_pa_alcada()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_commercial_statuses constant text[] := ARRAY[
    'pending', 'sent', 'pending_approval', 'pending_singular_approval'
  ];
  v_entering boolean := false;
  v_seller uuid;
  v_pa_id uuid;
  v_limit numeric;
  v_competence timestamptz;
BEGIN
  IF current_user IN ('postgres', 'supabase_admin', 'service_role', 'supabase_storage_admin') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    v_entering := NEW.status::text = ANY (v_commercial_statuses);
  ELSE
    v_entering := NEW.status::text = ANY (v_commercial_statuses)
      AND (
        OLD.status::text <> ALL (v_commercial_statuses)
        OR NEW.total IS DISTINCT FROM OLD.total
      );
  END IF;

  IF NOT v_entering THEN
    RETURN NEW;
  END IF;

  v_seller := COALESCE(NEW.seller_id, auth.uid());
  IF v_seller IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT p.pa_id INTO v_pa_id FROM public.profiles p WHERE p.id = v_seller;
  IF v_pa_id IS NULL THEN
    RETURN NEW;
  END IF;

  v_competence := COALESCE(NEW.created_at, now());
  SELECT b.limite_alcada INTO v_limit
    FROM public.pa_budgets b
   WHERE b.pa_id = v_pa_id
     AND b.ano = EXTRACT(YEAR FROM v_competence)::integer
     AND b.mes = EXTRACT(MONTH FROM v_competence)::integer;

  IF v_limit IS NULL OR v_limit <= 0 OR COALESCE(NEW.total, 0) <= v_limit THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION USING
    ERRCODE = '23514',
    MESSAGE = format(
      'O orçamento (%s) supera a alçada de %s do PA nesta competência. Reduza o valor ou peça aumento de limite antes de enviar.',
      to_char(COALESCE(NEW.total, 0), 'FM9999999990D00'),
      to_char(v_limit, 'FM9999999990D00')
    );
END;
$function$;

REVOKE ALL ON FUNCTION public.quote_respects_pa_alcada()
  FROM PUBLIC, anon, authenticated;

COMMENT ON FUNCTION public.quote_respects_pa_alcada() IS
  'SIC-026: impede gravar orçamento acima da alçada do PA na etapa de orçamento, igual ao pedido.';

-- Preflight: a função precisa comparar status como texto e continuar recusando
-- com 23514; sem isso o gatilho volta a estourar em `text = quote_status`.
DO $preflight$
DECLARE
  v_src text;
BEGIN
  SELECT prosrc INTO v_src FROM pg_proc
   WHERE proname = 'quote_respects_pa_alcada' AND pronamespace = 'public'::regnamespace;

  IF v_src IS NULL THEN
    RAISE EXCEPTION 'preflight: função quote_respects_pa_alcada ausente';
  END IF;
  IF v_src LIKE '%quote_status[]%' THEN
    RAISE EXCEPTION 'preflight: função ainda declara quote_status[] (incompatível com quotes.status text)';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
     WHERE tgrelid = 'public.quotes'::regclass
       AND tgname = 'zzzz_quote_respects_pa_alcada'
  ) THEN
    RAISE EXCEPTION 'preflight: gatilho zzzz_quote_respects_pa_alcada ausente em public.quotes';
  END IF;
END;
$preflight$;
