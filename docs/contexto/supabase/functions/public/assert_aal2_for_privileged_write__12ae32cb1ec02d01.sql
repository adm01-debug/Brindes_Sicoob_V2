CREATE OR REPLACE FUNCTION public.assert_aal2_for_privileged_write()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_has_factor boolean;
BEGIN
  -- Sem JWT (cron, rotina, service_role): não há sessão humana para exigir fator.
  IF auth.uid() IS NULL THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM auth.mfa_factors f
    WHERE f.user_id = auth.uid()
      AND f.status::text = 'verified'
  ) INTO v_has_factor;

  IF NOT v_has_factor THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  IF public.current_aal_is_2() THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  RAISE EXCEPTION
    'MFA obrigatorio: conceder papel ou alterar credencial tecnica exige segundo fator (aal2)'
    USING ERRCODE = '42501',
          HINT = 'Confirme o codigo TOTP na sessao antes desta operacao.';
END;
$function$
