CREATE OR REPLACE FUNCTION public.desativar_ausentes_espelho(p_tabela text, p_ids uuid[] DEFAULT '{}'::uuid[])
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_desativados integer := 0;
BEGIN
  IF p_tabela NOT IN ('espelho_fornecedores', 'espelho_transportadoras', 'espelho_colaboradores') THEN
    RAISE EXCEPTION 'tabela de espelho desconhecida: %', p_tabela;
  END IF;

  EXECUTE format(
    'UPDATE public.%I SET ativo = false, updated_at = now()
      WHERE ativo = true
        AND NOT (source_id = ANY($1))',
    p_tabela
  ) USING COALESCE(p_ids, '{}'::uuid[]);

  GET DIAGNOSTICS v_desativados = ROW_COUNT;
  RETURN v_desativados;
END
$function$
