CREATE OR REPLACE FUNCTION public.sicoob_actor_can_approve(p_actor_id uuid, p_order_id uuid, p_board_only boolean DEFAULT false, p_ignore_upper_ceiling boolean DEFAULT false)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
      FROM public.sicoob_orders o
      CROSS JOIN LATERAL public.get_sicoob_order_approval_policy(o.id) policy
      LEFT JOIN public.cooperativas coop
        ON coop.id = o.cooperative_id
     WHERE o.id = p_order_id
       AND (
         NOT policy.forbid_self_approval
         OR o.created_by IS DISTINCT FROM p_actor_id
       )
       AND EXISTS (
         SELECT 1
           FROM public.profiles p
          WHERE (p.user_id = p_actor_id OR p.id = p_actor_id)
            AND (
              NOT policy.require_active_membership
              OR (p.is_active IS TRUE AND p.deleted_at IS NULL)
            )
            AND (
              -- Perfis administrativos decidem qualquer pedido, em qualquer alçada.
              EXISTS (
                SELECT 1 FROM public.user_roles ur
                 WHERE ur.user_id = p_actor_id
                   AND ur.role::text IN ('admin', 'dev', 'supervisor')
              )
              OR (
                -- Regra de alçada: pedido acima do teto exige instância de Diretoria
                -- (p_board_only) ou a renúncia explícita (p_ignore_upper_ceiling).
                -- Fica fora do EXISTS de papeis de propósito: com `p_board_only = true`
                -- os papeis operacionais ficam bloqueados e o pedido é encaminhado à
                -- Diretoria, sem que isso remova o bloqueio pela alçada.
                NOT (
                  COALESCE(o.total_amount, 0) > coop.alcada_superior_threshold
                  AND coop.alcada_superior_threshold IS NOT NULL
                  AND NOT p_ignore_upper_ceiling
                )
                -- Só existe caminho de Diretoria. `p_board_only` não é credencial
                -- própria: quem chega aqui sem perfil administrativo não aprova.
                AND NOT p_board_only
                AND (
                  (
                    EXISTS (
                      SELECT 1 FROM public.user_roles ur
                       WHERE ur.user_id = p_actor_id
                         AND ur.role::text IN ('gestor_compras', 'comprador_singular')
                    )
                    AND p.cooperativa_id = o.cooperative_id
                  )
                  OR (
                    EXISTS (
                      SELECT 1 FROM public.user_roles ur
                       WHERE ur.user_id = p_actor_id
                         AND ur.role::text = 'gerente_pa'
                    )
                    AND p.pa_id = o.pa_id
                  )
                )
              )
              OR (
                -- Pedido acima do teto encaminhado para decisão colegiada (p_board_only):
                -- decide quem ja tem papel de compras DA MESMA cooperativa. Antes desta
                -- republicacao o ramo nao checava papel nem cooperativa e qualquer usuario
                -- com profile ativo passava (preflight de 09/12/2026).
                p_board_only
                AND COALESCE(o.total_amount, 0) > coop.alcada_superior_threshold
                AND coop.alcada_superior_threshold IS NOT NULL
                AND p.cooperativa_id = o.cooperative_id
                AND EXISTS (
                  SELECT 1 FROM public.user_roles ur
                   WHERE ur.user_id = p_actor_id
                     AND ur.role::text IN ('gestor_compras', 'comprador_singular')
                )
              )
            )
       )
  );
$function$
