CREATE OR REPLACE FUNCTION public.assert_pa_budget_value_authority()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_pa_id uuid;
BEGIN
  -- Sem JWT (cron, service_role, rotina de manutenção) não há ator a limitar.
  IF auth.uid() IS NULL THEN
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
  END IF;

  v_pa_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.pa_id ELSE NEW.pa_id END;

  IF has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
  END IF;

  IF public.is_gestor_compras()
     AND EXISTS (
       SELECT 1
         FROM public.postos_atendimento pa
        WHERE pa.id = v_pa_id
          AND pa.cooperativa_id = public.current_user_cooperativa_id()
     ) THEN
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
  END IF;

  RAISE EXCEPTION
    'Verba e alçada do posto só podem ser definidas pelo gestor de compras da própria cooperativa.'
    USING ERRCODE = '42501';
END;
$function$
