CREATE OR REPLACE FUNCTION public.password_verification_hook(event jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_user_id uuid := (event->>'user_id')::uuid;
  v_email text;
  cfg public.access_security_settings;
  veredito public.pre_login_ip_checks;
BEGIN
  -- Senha invalida: deixa o proprio GoTrue tratar (nao e assunto de IP).
  IF (event->>'valid') IS DISTINCT FROM 'true' THEN
    RETURN jsonb_build_object('decision', 'continue');
  END IF;

  SELECT * INTO cfg FROM public.access_security_settings ORDER BY updated_at DESC LIMIT 1;
  IF cfg IS NULL OR NOT (cfg.ip_whitelist_enabled OR cfg.city_whitelist_enabled) THEN
    RETURN jsonb_build_object('decision', 'continue');
  END IF;

  SELECT email INTO v_email FROM auth.users WHERE id = v_user_id;
  IF v_email IS NULL THEN
    RETURN jsonb_build_object('decision', 'continue');
  END IF;

  SELECT * INTO veredito
    FROM public.pre_login_ip_checks
    WHERE email_normalizado = lower(btrim(v_email))
      AND checked_at > now() - interval '90 seconds'
    ORDER BY checked_at DESC
    LIMIT 1;

  IF veredito IS NULL THEN
    -- Restricao ativa e sem veredito recente: a tela oficial sempre chama
    -- pre-login-ip-check antes do signIn, entao a ausencia indica bypass
    -- (chamada direta a API) ou latencia extrema -- falha fechada.
    RETURN jsonb_build_object(
      'decision', 'reject',
      'message', 'Nao foi possivel confirmar seu IP de acesso. Tente novamente pela tela de login.',
      'should_logout_user', true
    );
  END IF;

  IF NOT veredito.allowed THEN
    RETURN jsonb_build_object(
      'decision', 'reject',
      'message', 'Seu IP ou localizacao nao esta autorizado a acessar o sistema.',
      'should_logout_user', true
    );
  END IF;

  RETURN jsonb_build_object('decision', 'continue');
END;
$function$
