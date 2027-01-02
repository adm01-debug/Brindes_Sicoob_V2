CREATE OR REPLACE FUNCTION public.expirar_orcamentos_vencidos()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_qtd integer;
BEGIN
  -- O guard vigente (guard_quote_governance_write) recusa mudar `status` fora
  -- de fluxo autorizado. Esta rotina é o fluxo autorizado da expiração: abre a
  -- exceção dela e só dela, pelo nome da função de origem.
  PERFORM set_config('app.quote_governance_write', 'true', true);

  WITH alvo AS (
    UPDATE public.quotes q
       SET status = 'expired',
           updated_at = now()
     WHERE q.valid_until IS NOT NULL
       AND q.valid_until::date < (now() AT TIME ZONE 'America/Sao_Paulo')::date
       AND q.deleted_at IS NULL
       AND COALESCE(q.is_latest_version, true)
       AND q.status::text IN ('sent', 'viewed', 'pending')
    RETURNING q.id, q.seller_id
  ), hist AS (
    INSERT INTO public.quote_history (quote_id, user_id, action, description)
    SELECT a.id, a.seller_id, 'expired',
           'Orçamento expirado automaticamente por atingir a data de validade.'
      FROM alvo a
    RETURNING 1
  )
  SELECT count(*) INTO v_qtd FROM alvo;

  RETURN COALESCE(v_qtd, 0);
END;
$function$
