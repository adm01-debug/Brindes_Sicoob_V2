-- SIC-114: emissor unico dos avisos internos de arte, documento, remessa e
-- avaria.
--
-- O `src/services/sicoob/notificationService.ts` do ramo chama
-- `notify_internal_event` e o proprio comentario dele diz "migration SIC-114",
-- mas nenhuma migration criava a funcao (medido em cfmzkthhgliqelozlmwu,
-- 31/12/2026: ausente no repositorio e em producao). Era isso que reprovava o
-- `check-runtime-refs`.
--
-- Regras:
--   * o cliente manda so o evento e a referencia; **quem escolhe o
--     destinatario e o banco**, a partir dos papeis -- nunca o navegador;
--   * aviso nunca derruba o negocio: a funcao devolve `{ entregues: n,
--     avisados: [...] }` e nao lanca quando nao ha destinatario;
--   * `notifications.priority` e inteiro (0-10) e `channels` e `text[]`,
--     exatamente o que o servico envia;
--   * nao avisa o proprio ator.
--
-- Volta: supabase/volta/20261231235990_sic114_avisos_internos.volta.sql

BEGIN;

CREATE OR REPLACE FUNCTION public.notify_internal_event(
  p_title text,
  p_message text,
  p_type text,
  p_category text,
  p_priority integer,
  p_channels text[],
  p_action_url text DEFAULT NULL,
  p_source_system text DEFAULT NULL,
  p_source_entity_type text DEFAULT NULL,
  p_source_entity_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_ator uuid := (SELECT auth.uid());
  v_destinatarios uuid[];
  v_entregues integer := 0;
BEGIN
  IF v_ator IS NULL THEN
    RAISE EXCEPTION 'E preciso estar autenticado.';
  END IF;
  IF coalesce(btrim(p_title), '') = '' OR coalesce(btrim(p_message), '') = '' THEN
    RAISE EXCEPTION 'Aviso sem titulo ou mensagem.';
  END IF;
  IF coalesce(p_type, 'info') NOT IN ('info','success','warning','error') THEN
    RAISE EXCEPTION 'Tipo de aviso invalido: %.', p_type;
  END IF;

  -- Destinatario: supervisao do Sicoob. Sem destinatario, o chamador segue
  -- normalmente (regra 1 do servico).
  SELECT coalesce(array_agg(DISTINCT ur.user_id), ARRAY[]::uuid[])
    INTO v_destinatarios
    FROM public.user_roles ur
    JOIN public.profiles p
      ON p.user_id = ur.user_id
   WHERE ur.role IN ('admin','gerente_pa','gestor_compras','comprador_singular')
     AND coalesce(p.is_active, true) IS TRUE
     AND p.deleted_at IS NULL
     AND ur.user_id <> v_ator;

  IF v_destinatarios = ARRAY[]::uuid[] THEN
    RETURN jsonb_build_object('entregues', 0, 'avisados', ARRAY[]::uuid[]);
  END IF;

  INSERT INTO public.notifications (
    user_id, title, message, type, category, priority, channels,
    action_url, source_system, source_entity_type, source_entity_id
  )
  SELECT d, btrim(p_title), btrim(p_message), coalesce(p_type, 'info'),
         p_category,
         greatest(0, least(10, coalesce(p_priority, 3))),
         coalesce(p_channels, ARRAY['in_app']::text[]),
         p_action_url, coalesce(p_source_system, 'sicoob'),
         p_source_entity_type, p_source_entity_id
    FROM unnest(v_destinatarios) AS d;

  GET DIAGNOSTICS v_entregues = ROW_COUNT;

  RETURN jsonb_build_object('entregues', v_entregues, 'avisados', v_destinatarios);
END;
$function$;

REVOKE ALL ON FUNCTION public.notify_internal_event(text,text,text,text,integer,text[],text,text,text,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.notify_internal_event(text,text,text,text,integer,text[],text,text,text,uuid) TO authenticated;

COMMIT;