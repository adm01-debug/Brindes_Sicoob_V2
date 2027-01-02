CREATE OR REPLACE FUNCTION public.lgpd_resumo_acesso(_dias integer DEFAULT 30)
 RETURNS TABLE(user_email text, recurso text, acessos bigint, ultimo_acesso timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  -- Relatorio do encarregado: so admin e dev. Sem esta guarda, qualquer pessoa
  -- logada via o acesso de todo mundo a dado pessoal (a funcao e SECURITY DEFINER
  -- e le o log inteiro, nao o que a policy da tabela deixaria ver).
  IF NOT (public.is_admin(auth.uid()) OR public.is_dev(auth.uid())) THEN
    RAISE EXCEPTION 'DB-26: resumo de acesso a dado pessoal e restrito a admin e dev'
      USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT
    COALESCE(a.user_email, 'desconhecido') AS user_email,
    a.table_name AS recurso,
    count(*) AS acessos,
    max(a.access_time) AS ultimo_acesso
  FROM public.sensitive_access_logs a
  WHERE a.access_time >= now() - make_interval(days => GREATEST(COALESCE(_dias, 30), 1))
  GROUP BY 1, 2
  ORDER BY 3 DESC;
END;
$function$
