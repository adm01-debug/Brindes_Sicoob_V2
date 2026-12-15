-- A-05: quem recebe a delegacao de aprovacao precisa enxergar o pedido que
-- deveria decidir. Em producao a regra de leitura so consultava
-- sicoob_actor_can_manage_fulfillment, entao o delegado nao via a fila nem o
-- pedido e a aprovacao travava quando o titular saia.
--
-- A delegacao vigente ja e reconhecida em producao por
-- sicoob_actor_has_active_approval_delegation (vigencia, escopo de cooperativa/PA,
-- perfil ativo do substituto e autoridade do delegante). A leitura passa a
-- aceitar essa mesma prova, sem alterar a autoridade de escrita, que continua
-- restrita a sicoob_actor_can_manage_fulfillment.

CREATE OR REPLACE FUNCTION public.sicoob_current_actor_can_read_order(p_order_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT auth.uid() IS NOT NULL
    AND (
      public.sicoob_actor_can_manage_fulfillment(auth.uid(), p_order_id)
      OR public.sicoob_actor_has_active_approval_delegation(auth.uid(), p_order_id)
    )
$function$;

COMMENT ON FUNCTION public.sicoob_current_actor_can_read_order(uuid) IS
  'Leitura do pedido Sicoob: gestao de fulfillment ou delegacao de aprovacao vigente (A-05).';
