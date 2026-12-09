CREATE OR REPLACE FUNCTION public.build_pending_digests()
 RETURNS TABLE(digests_criados integer, usuarios_avaliados integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_criados integer := 0;
  v_avaliados integer := 0;
  v_linha record;
  v_itens jsonb;
  v_assunto text;
BEGIN
  FOR v_linha IN
    SELECT
      p.user_id,
      p.digest_frequency,
      CASE WHEN p.digest_frequency = 'weekly' THEN now() - interval '7 days'
           ELSE now() - interval '24 hours' END AS janela
    FROM public.notification_preferences p
    WHERE p.digest_enabled IS TRUE
      -- nao empilhar resumos: se ja existe um pendente, espera o envio
      AND NOT EXISTS (
        SELECT 1 FROM public.notification_digests d
        WHERE d.user_id = p.user_id AND d.status IN ('pending', 'processing')
      )
  LOOP
    v_avaliados := v_avaliados + 1;

    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'id', n.id,
          'title', n.title,
          'message', n.message,
          'action_url', COALESCE(n.action_url, '')
        )
        ORDER BY n.created_at DESC
      ),
      '[]'::jsonb
    )
    INTO v_itens
    FROM public.workspace_notifications n
    WHERE n.user_id = v_linha.user_id
      AND n.is_read IS FALSE
      AND n.created_at >= v_linha.janela;

    -- sem novidade na janela nao se manda e-mail vazio
    IF jsonb_array_length(v_itens) = 0 THEN
      CONTINUE;
    END IF;

    v_assunto := CASE v_linha.digest_frequency
      WHEN 'weekly' THEN 'Resumo semanal de notificacoes'
      ELSE 'Resumo diario de notificacoes'
    END;

    INSERT INTO public.notification_digests (
      user_id, subject, content_data, status, scheduled_for
    ) VALUES (
      v_linha.user_id, v_assunto, v_itens, 'pending', now()
    );

    v_criados := v_criados + 1;
  END LOOP;

  RETURN QUERY SELECT v_criados, v_avaliados;
END;
$function$
