CREATE OR REPLACE FUNCTION public.consultar_dado_pessoal(_recurso text, _registro_id text DEFAULT NULL::text, _campos text[] DEFAULT '{}'::text[], _finalidade text DEFAULT 'operacao'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_email text;
  v_id uuid := auth.uid();
BEGIN
  IF v_id IS NULL THEN
    RAISE EXCEPTION 'consulta exige usuario autenticado' USING ERRCODE = '28000';
  END IF;

  IF _recurso IS NULL OR length(btrim(_recurso)) = 0 THEN
    RAISE EXCEPTION 'recurso obrigatorio' USING ERRCODE = '22023';
  END IF;

  SELECT u.email INTO v_email FROM auth.users u WHERE u.id = v_id;

  INSERT INTO public.sensitive_access_logs
    (user_id, user_email, table_name, record_id, columns_accessed, purpose, client_ip, user_agent)
  VALUES (
    v_id,
    v_email,
    left(btrim(_recurso), 120),
    CASE WHEN _registro_id ~* '^[0-9a-f-]{36}$' THEN _registro_id::uuid ELSE NULL END,
    COALESCE(_campos, '{}'),
    CASE WHEN _finalidade IN ('operacao','suporte','auditoria','exportacao')
         THEN _finalidade ELSE 'operacao' END,
    current_setting('request.headers', true)::json ->> 'x-real-ip',
    left(current_setting('request.headers', true)::json ->> 'user-agent', 300)
  );

  RETURN jsonb_build_object('ok', true);
END;
$function$
