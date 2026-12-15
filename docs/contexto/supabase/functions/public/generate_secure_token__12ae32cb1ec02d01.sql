CREATE OR REPLACE FUNCTION public.generate_secure_token()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  -- 32 bytes = 64 caracteres hex
  NEW.token := encode(extensions.gen_random_bytes(32), 'hex');
  RETURN NEW;
END;
$function$
