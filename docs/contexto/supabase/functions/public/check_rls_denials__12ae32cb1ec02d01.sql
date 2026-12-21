CREATE OR REPLACE FUNCTION public.check_rls_denials()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_table text;
  v_total bigint;
  v_usuarios bigint;
  v_abertos jsonb := '[]'::jsonb;
  v_janela interval := interval '15 minutes';
  v_minimo bigint := 25;
BEGIN
  FOR v_table, v_total, v_usuarios IN
    SELECT d.table_name, count(*), count(DISTINCT d.user_id)
      FROM public.rls_denial_log d
     WHERE d.created_at > now() - v_janela
     GROUP BY d.table_name
    HAVING count(*) >= v_minimo
  LOOP
    v_abertos := v_abertos || jsonb_build_object(
      'table', v_table, 'denials', v_total, 'usuarios', v_usuarios
    );

    IF EXISTS (
      SELECT 1 FROM public.workspace_notifications n
       WHERE n.metadata ->> 'incident_key' = 'rls_denial_burst:' || v_table
         AND n.created_at > now() - v_janela
    ) THEN
      CONTINUE;
    END IF;

    INSERT INTO public.workspace_notifications (user_id, title, message, type, category, action_url, metadata)
    SELECT ur.user_id,
           'Negacoes de RLS em volume',
           format('%s registrou %s negacoes de RLS de %s usuario(s) nos ultimos 15 minutos. Pode ser hook apontando para tabela fora do escopo ou policy quebrada.',
                  v_table, v_total, v_usuarios),
           'warning',
           'security',
           '/admin/seguranca',
           jsonb_build_object(
             'incident_key', 'rls_denial_burst:' || v_table,
             'table', v_table,
             'denials', v_total,
             'usuarios', v_usuarios
           )
      FROM public.user_roles ur
     WHERE ur.role::text = 'admin';
  END LOOP;

  RETURN jsonb_build_object('janela', v_janela, 'tabelas_com_negacao', v_abertos);
END;
$function$
