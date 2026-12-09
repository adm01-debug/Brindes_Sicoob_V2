-- Republicacao de 20261202170000_sicoob_alcada_superior_na_autorizacao.sql.
-- O ultimo ramo do OR (`p_board_only AND total > teto`) nao checava papel nem cooperativa: com o pedido em
-- escalated_to_board acima do teto, qualquer usuario com profile ativo (vendedor, outra cooperativa) passava em
-- sicoob_actor_can_approve. O ramo passa a exigir gestor_compras/comprador_singular da MESMA cooperativa (o
-- cenario que o simulador de CI ja exercitava); admin/dev/supervisor seguem cobertos pelo primeiro ramo.
-- Migration mesclada e imutavel: a original sai da allowlist e esta versao entra no mesmo lugar.

-- VAR-202  Teto de alcada superior na decisao de aprovacao.
--
-- Sintoma: `sicoob_actor_can_approve()` decidia apenas por papel e escopo
-- (cooperativa/PA), sem olhar o valor do pedido. Um `gerente_pa` aprovava
-- pedido de qualquer valor, inclusive acima de `cooperativas.
-- alcada_superior_threshold` (hoje R$ 50.000,00 nas duas cooperativas), que
-- pela regra de negocio exige decisao da Diretoria.
--
-- Evidencia de que a regra existia e nao executava: `determine_sicoob_order_flow_status()`
-- le `alcada_superior_threshold` e grava `escalated_to_board`, mas nao esta ligada a
-- nenhum trigger (`pg_trigger.tgfoid` retornou zero linhas)  codigo morto.
--
-- Correcao: a checagem entra na propria autorizacao, ponto unico usado por
-- `approve_sicoob_order` (direto) e por `resolve_sicoob_approval_authority`
-- (delegante do substituto), entao vale tambem para aprovacao delegada.
--
-- Regra implementada:
--   * pedido acima do teto (`total_amount > alcada_superior_threshold`) so pode ser
--     decidido em instancia de Diretoria (`p_board_only = true`) ou pelos perfis
--     administrativos (admin/dev/supervisor). Perfis operacionais de PA/cooperativa
--     ficam barrados.
--   * pedido ate o teto segue exatamente a regra anterior.
--   * sem teto configurado (`NULL`) nada muda.
--
-- Retrocompatibilidade: `p_ignore_upper_ceiling` entra com DEFAULT false, entao toda
-- chamada existente de 3 argumentos passa a respeitar o teto, sem reescrita de chamador.
-- Ordem dos parametros mantida porque `20260927193000_sicoob_cross_cooperative_rls.sql`
-- concede EXECUTE pela assinatura (uuid, uuid, boolean).

-- Removida antes de recriar: `CREATE OR REPLACE` com assinatura diferente cria uma
-- SOBRECARGA, e a versao de 3 argumentos continuaria chamavel  ou seja, o caminho
-- sem teto sobreviveria dentro do proprio banco.
DROP FUNCTION IF EXISTS public.sicoob_actor_can_approve(uuid, uuid, boolean);

CREATE OR REPLACE FUNCTION public.sicoob_actor_can_approve(
  p_actor_id uuid,
  p_order_id uuid,
  p_board_only boolean DEFAULT false,
  p_ignore_upper_ceiling boolean DEFAULT false
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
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
$$;

REVOKE ALL ON FUNCTION public.sicoob_actor_can_approve(uuid, uuid, boolean, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.sicoob_actor_can_approve(uuid, uuid, boolean, boolean) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sicoob_actor_can_approve(uuid, uuid, boolean, boolean)
  TO service_role;

-- Reversao (manual, fora de linha de produção):
--   DROP FUNCTION IF EXISTS public.sicoob_actor_can_approve(uuid, uuid, boolean, boolean);
--   CREATE OR REPLACE FUNCTION public.sicoob_actor_can_approve(
--     p_actor_id uuid, p_order_id uuid, p_board_only boolean DEFAULT false)
--   ... (corpo da versao anterior, sem o LEFT JOIN em cooperativas e sem a
--        condicao de alcada)
