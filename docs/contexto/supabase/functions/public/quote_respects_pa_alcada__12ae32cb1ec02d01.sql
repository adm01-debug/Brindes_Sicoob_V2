CREATE OR REPLACE FUNCTION public.quote_respects_pa_alcada()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_commercial_statuses constant text[] := ARRAY[
    'pending', 'sent', 'pending_approval', 'pending_singular_approval'
  ];
  v_entering boolean := false;
  v_seller uuid;
  v_pa_id uuid;
  v_competence timestamptz;
  v_verba record;
  v_total numeric;
BEGIN
  -- Nao pula pelo `current_user`: o gatilho `zzzz_quote_respects_pa_alcada` roda a
  -- serviço (o mesmo de `bulk_update_quote_status_atomic`, que é SECURITY DEFINER),
  -- então `current_user` é o dono e a conferência nunca acontecia no avanço de
  -- status. O superusuário só é dispensado quando não há ator de sessão
  -- (`auth.uid()` vazio), que é o caso de carga e manutenção.
  IF current_user IN ('postgres', 'supabase_admin', 'service_role', 'supabase_storage_admin')
     AND auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;
  -- `NEW.status` já em `v_commercial_statuses` e apenas com o `total` alterado
  -- também consome verba: antes a condição só olhava a ENTRADA no fluxo
  -- comercial e a troca `draft` -> `pending_singular_approval` (as duas pontas
  -- dentro da lista) passava sem conferir alçada nem saldo do PA.
  IF TG_OP = 'INSERT' THEN
    v_entering := NEW.status::text = ANY (v_commercial_statuses);
  ELSE
    v_entering := (NEW.status::text = ANY (v_commercial_statuses)
                   AND OLD.status::text <> ALL (v_commercial_statuses))
                  OR (NEW.status::text = ANY (v_commercial_statuses)
                      AND NEW.total IS DISTINCT FROM OLD.total);
  END IF;
  IF NOT v_entering THEN
    RETURN NEW;
  END IF;
  v_seller := COALESCE(NEW.seller_id, auth.uid());
  -- PLA-T056: `seller_id` é o usuário autenticado, que casa com
  -- `profiles.user_id`. A versão anterior procurava por `profiles.id` e nunca
  -- achava o PA. `NEW.pa_id` vem na frente por ser o vínculo gravado no próprio
  -- orçamento.
  v_pa_id := NEW.pa_id;
  IF v_pa_id IS NULL AND v_seller IS NOT NULL THEN
    SELECT p.pa_id INTO v_pa_id FROM public.profiles p WHERE p.user_id = v_seller;
  END IF;
  IF v_pa_id IS NULL THEN
    RETURN NEW;
  END IF;
  v_total := COALESCE(NEW.total, 0);
  v_competence := COALESCE(NEW.created_at, now());
  SELECT * INTO v_verba
    FROM public.pa_verba_estado_para_orcamento(v_pa_id, v_competence, NEW.id, true);
  IF NOT v_verba.configurada THEN
    RAISE EXCEPTION USING
      ERRCODE = '23514',
      MESSAGE = 'A verba desta competência ainda não foi configurada para o seu PA.';
  END IF;
  IF COALESCE(v_verba.limite_alcada, 0) > 0 AND v_total > v_verba.limite_alcada THEN
    RAISE EXCEPTION USING
      ERRCODE = '23514',
      MESSAGE = format(
        'O orçamento (%s) supera a alçada de %s do PA nesta competência. Reduza o valor ou peça aumento de limite antes de enviar.',
        to_char(v_total, 'FM9999999990D00'),
        to_char(v_verba.limite_alcada, 'FM9999999990D00')
      );
  END IF;
  -- Verba planejada <= 0 significa competência sem teto definido: o navegador
  -- também libera nesse caso (`budget.verba_total <= 0`).
  IF COALESCE(v_verba.planejada, 0) > 0
     AND v_total + COALESCE(v_verba.em_voo, 0) > COALESCE(v_verba.disponivel, 0) THEN
    RAISE EXCEPTION USING
      ERRCODE = '23514',
      MESSAGE = format(
        'A verba do PA nesta competência não cobre este orçamento: saldo livre de %s, %s já comprometido em orçamentos em aberto e %s solicitado.',
        to_char(v_verba.disponivel, 'FM9999999990D00'),
        to_char(COALESCE(v_verba.em_voo, 0), 'FM9999999990D00'),
        to_char(v_total, 'FM9999999990D00')
      );
  END IF;
  RETURN NEW;
END;
$function$
