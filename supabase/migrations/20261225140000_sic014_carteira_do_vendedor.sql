-- SIC-014 — carteira formal do vendedor.
--
-- Hoje a "carteira" do vendedor é derivada dos pedidos que ele mesmo criou
-- (src/services/sicoob/statsService.ts). Sem entidade própria o vendedor não
-- recebe PA de outro vendedor, não cobre férias e a leitura dos pedidos da
-- carteira depende de RLS genérica. Esta migration cria a atribuição
-- vendedor × PA, a leitura por carteira e as RPCs de gestão.

CREATE TABLE IF NOT EXISTS public.sicoob_carteira_vendedor (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cooperativa_id uuid NOT NULL REFERENCES public.cooperativas(id) ON DELETE CASCADE,
  vendedor_user_id uuid NOT NULL,
  pa_id uuid NOT NULL REFERENCES public.postos_atendimento(id) ON DELETE CASCADE,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sicoob_carteira_vendedor_unica UNIQUE (vendedor_user_id, pa_id)
);

CREATE INDEX IF NOT EXISTS idx_sic014_carteira_cooperativa
  ON public.sicoob_carteira_vendedor (cooperativa_id);
CREATE INDEX IF NOT EXISTS idx_sic014_carteira_pa
  ON public.sicoob_carteira_vendedor (pa_id);

ALTER TABLE public.sicoob_carteira_vendedor ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.sicoob_carteira_vendedor FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sicoob_carteira_vendedor TO authenticated;
GRANT ALL ON public.sicoob_carteira_vendedor TO service_role;

-- vínculos institucionais ativos que enxergam/gerem a carteira
CREATE OR REPLACE FUNCTION public.sic014_pode_gerir_carteira(p_cooperativa_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT public.is_admin()
    OR (
      p_cooperativa_id IS NOT NULL
      AND p_cooperativa_id = public.current_user_cooperativa_id()
      AND (
        public.has_role((SELECT auth.uid()), 'gestor_compras'::public.app_role)
        OR public.has_role((SELECT auth.uid()), 'comprador_singular'::public.app_role)
        OR public.has_role((SELECT auth.uid()), 'supervisor'::public.app_role)
      )
    );
$$;

REVOKE ALL ON FUNCTION public.sic014_pode_gerir_carteira(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sic014_pode_gerir_carteira(uuid) TO authenticated, service_role;

COMMENT ON POLICY sicoob_carteira_vendedor_select ON public.sicoob_carteira_vendedor IS
  'o vendedor enxerga a própria carteira; a gestão enxerga a da cooperativa';
DROP POLICY IF EXISTS sicoob_carteira_vendedor_select ON public.sicoob_carteira_vendedor;
CREATE POLICY sicoob_carteira_vendedor_select
  ON public.sicoob_carteira_vendedor FOR SELECT TO authenticated
  USING (
    vendedor_user_id = (SELECT auth.uid())
    OR public.sic014_pode_gerir_carteira(cooperativa_id)
  );

DROP POLICY IF EXISTS sicoob_carteira_vendedor_write ON public.sicoob_carteira_vendedor;
CREATE POLICY sicoob_carteira_vendedor_write
  ON public.sicoob_carteira_vendedor FOR INSERT TO authenticated
  WITH CHECK (public.sic014_pode_gerir_carteira(cooperativa_id));

DROP POLICY IF EXISTS sicoob_carteira_vendedor_update ON public.sicoob_carteira_vendedor;
CREATE POLICY sicoob_carteira_vendedor_update
  ON public.sicoob_carteira_vendedor FOR UPDATE TO authenticated
  USING (public.sic014_pode_gerir_carteira(cooperativa_id))
  WITH CHECK (public.sic014_pode_gerir_carteira(cooperativa_id));

DROP POLICY IF EXISTS sicoob_carteira_vendedor_delete ON public.sicoob_carteira_vendedor;
CREATE POLICY sicoob_carteira_vendedor_delete
  ON public.sicoob_carteira_vendedor FOR DELETE TO authenticated
  USING (public.sic014_pode_gerir_carteira(cooperativa_id));

CREATE OR REPLACE FUNCTION public.tg_sic014_carteira_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tg_sic014_carteira_updated_at ON public.sicoob_carteira_vendedor;
CREATE TRIGGER tg_sic014_carteira_updated_at
  BEFORE UPDATE ON public.sicoob_carteira_vendedor
  FOR EACH ROW EXECUTE FUNCTION public.tg_sic014_carteira_updated_at();

-- um vendedor só recebe PA da própria cooperativa
CREATE OR REPLACE FUNCTION public.tg_sic014_valida_vinculo()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_pa_cooperativa uuid;
BEGIN
  SELECT pa.cooperativa_id INTO v_pa_cooperativa
    FROM public.postos_atendimento AS pa
   WHERE pa.id = NEW.pa_id;

  IF v_pa_cooperativa IS NULL THEN
    RAISE EXCEPTION 'PA % não encontrado', NEW.pa_id;
  END IF;

  IF v_pa_cooperativa IS DISTINCT FROM NEW.cooperativa_id THEN
    RAISE EXCEPTION 'O PA % não pertence à cooperativa informada', NEW.pa_id;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tg_sic014_valida_vinculo ON public.sicoob_carteira_vendedor;
CREATE TRIGGER tg_sic014_valida_vinculo
  BEFORE INSERT OR UPDATE ON public.sicoob_carteira_vendedor
  FOR EACH ROW EXECUTE FUNCTION public.tg_sic014_valida_vinculo();

-- vendedor enxerga os pedidos dos PAs da própria carteira
CREATE OR REPLACE FUNCTION public.sic014_actor_is_carteira_of(p_actor_id uuid, p_pa_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT p_actor_id IS NOT NULL
    AND p_pa_id IS NOT NULL
    AND EXISTS (
      SELECT 1
        FROM public.sicoob_carteira_vendedor AS carteira
       WHERE carteira.vendedor_user_id = p_actor_id
         AND carteira.pa_id = p_pa_id
    );
$$;

REVOKE ALL ON FUNCTION public.sic014_actor_is_carteira_of(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sic014_actor_is_carteira_of(uuid, uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.sicoob_actor_can_manage_fulfillment(
  p_actor_id uuid,
  p_order_id uuid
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
    LEFT JOIN public.profiles p ON p.user_id = p_actor_id OR p.id = p_actor_id
    WHERE o.id = p_order_id
      AND (
        o.created_by = p_actor_id
        OR public.sic014_actor_is_carteira_of(p_actor_id, o.pa_id)
        OR EXISTS (
          SELECT 1 FROM public.user_roles ur
          WHERE ur.user_id = p_actor_id
            AND ur.role::text IN ('dev', 'supervisor')
        )
        OR (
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
            WHERE ur.user_id = p_actor_id AND ur.role::text = 'gerente_pa'
          )
          AND p.pa_id = o.pa_id
        )
      )
  );
$$;

REVOKE ALL ON FUNCTION public.sicoob_actor_can_manage_fulfillment(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sicoob_actor_can_manage_fulfillment(uuid, uuid) TO authenticated, service_role;

-- RPCs de gestão da carteira
CREATE OR REPLACE FUNCTION public.atribuir_pa_ao_vendedor(p_vendedor_id uuid, p_pa_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_cooperativa uuid;
  v_id uuid;
BEGIN
  SELECT pa.cooperativa_id INTO v_cooperativa
    FROM public.postos_atendimento AS pa
   WHERE pa.id = p_pa_id;

  IF v_cooperativa IS NULL THEN
    RAISE EXCEPTION 'PA % não encontrado', p_pa_id;
  END IF;

  IF NOT public.sic014_pode_gerir_carteira(v_cooperativa) THEN
    RAISE EXCEPTION 'Sem permissão para gerir a carteira desta cooperativa'
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.sicoob_carteira_vendedor (cooperativa_id, vendedor_user_id, pa_id, created_by)
  VALUES (v_cooperativa, p_vendedor_id, p_pa_id, (SELECT auth.uid()))
  ON CONFLICT (vendedor_user_id, pa_id) DO UPDATE SET updated_at = now()
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.remover_pa_do_vendedor(p_vendedor_id uuid, p_pa_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_cooperativa uuid;
BEGIN
  SELECT carteira.cooperativa_id INTO v_cooperativa
    FROM public.sicoob_carteira_vendedor AS carteira
   WHERE carteira.vendedor_user_id = p_vendedor_id
     AND carteira.pa_id = p_pa_id;

  IF v_cooperativa IS NULL THEN
    RETURN false;
  END IF;

  IF NOT public.sic014_pode_gerir_carteira(v_cooperativa) THEN
    RAISE EXCEPTION 'Sem permissão para gerir a carteira desta cooperativa'
      USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.sicoob_carteira_vendedor AS carteira
   WHERE carteira.vendedor_user_id = p_vendedor_id
     AND carteira.pa_id = p_pa_id;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.atribuir_pa_ao_vendedor(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.remover_pa_do_vendedor(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.atribuir_pa_ao_vendedor(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.remover_pa_do_vendedor(uuid, uuid) TO authenticated, service_role;

COMMENT ON TABLE public.sicoob_carteira_vendedor IS
  'SIC-014: carteira formal vendedor × posto de atendimento dentro da cooperativa.';
COMMENT ON FUNCTION public.sic014_actor_is_carteira_of(uuid, uuid) IS
  'SIC-014: confirma que o ator atende o PA pela carteira formal.';
