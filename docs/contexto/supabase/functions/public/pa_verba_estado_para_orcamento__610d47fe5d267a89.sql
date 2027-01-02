CREATE OR REPLACE FUNCTION public.pa_verba_estado_para_orcamento(p_pa_id uuid, p_competencia timestamp with time zone, p_quote_id uuid, p_travar_verba boolean DEFAULT false)
 RETURNS TABLE(configurada boolean, limite_alcada numeric, planejada numeric, disponivel numeric, em_voo numeric)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_em_voo_statuses constant text[] := ARRAY[
    'pending', 'sent', 'pending_approval', 'pending_singular_approval',
    'approved', 'approved_singular'
  ];
  v_ano integer := EXTRACT(YEAR FROM (p_competencia AT TIME ZONE 'America/Sao_Paulo'))::integer;
  v_mes integer := EXTRACT(MONTH FROM (p_competencia AT TIME ZONE 'America/Sao_Paulo'))::integer;
  v_budget public.pa_budgets%ROWTYPE;
  v_planejada numeric;
BEGIN
  IF p_pa_id IS NULL THEN
    RETURN QUERY SELECT false, NULL::numeric, NULL::numeric, NULL::numeric, 0::numeric;
    RETURN;
  END IF;
  IF COALESCE(p_travar_verba, false) THEN
    PERFORM 1
       FROM public.pa_budgets b
      WHERE b.pa_id = p_pa_id AND b.ano = v_ano AND b.mes = v_mes
        FOR UPDATE;
  END IF;
  SELECT * INTO v_budget
    FROM public.pa_budgets b
   WHERE b.pa_id = p_pa_id AND b.ano = v_ano AND b.mes = v_mes;
  IF NOT FOUND THEN
    RETURN QUERY SELECT false, NULL::numeric, NULL::numeric, NULL::numeric, 0::numeric;
    RETURN;
  END IF;
  -- Mesma leitura de `readPaBudgetAmounts`: planejada cai para `verba_total`
  -- quando `verba_planejada` ainda não foi preenchida.
  v_planejada := COALESCE(NULLIF(v_budget.verba_planejada, 0), v_budget.verba_total, 0);
  RETURN QUERY
  SELECT
    true,
    v_budget.limite_alcada,
    v_planejada,
    v_planejada
      - COALESCE(v_budget.verba_reservada, 0)
      - COALESCE(v_budget.verba_comprometida, 0)
      - COALESCE(v_budget.verba_consumida, 0),
    COALESCE((
      SELECT sum(COALESCE(q.total, 0))
        FROM public.quotes q
       WHERE q.pa_id = p_pa_id
         AND (p_quote_id IS NULL OR q.id <> p_quote_id)
         AND q.deleted_at IS NULL
         AND COALESCE(q.is_latest_version, true) IS TRUE
         AND q.status::text = ANY (v_em_voo_statuses)
         AND EXTRACT(YEAR FROM (COALESCE(q.created_at, now()) AT TIME ZONE 'America/Sao_Paulo'))::integer = v_ano
         AND EXTRACT(MONTH FROM (COALESCE(q.created_at, now()) AT TIME ZONE 'America/Sao_Paulo'))::integer = v_mes
    ), 0);
END;
$function$
