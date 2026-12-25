-- SIC-002: papel e escopo da Central.
--
-- Hoje a Central nao enxerga as compras das suas Singulares: quem tem visao regional e
-- um admin da Promo. Esta migration cria o vinculo explicito pessoa <-> Central, com papel
-- de leitura ou de gestao, e a funcao de leitura agregada que respeita esse vinculo.
--
-- Decisoes:
--  * vinculo explicito, nunca herdado de papel global — ser admin da Promo nao da Central
--    de graca, e ser da Central nao da admin;
--  * revogacao e soft (revoked_at) para preservar o historico de quem enxergava o que;
--  * a leitura agregada NUNCA devolve dado por PA nem por pessoa, so por Singular.

ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'central';

CREATE TABLE IF NOT EXISTS public.sicoob_central_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  central_id uuid NOT NULL REFERENCES public.sicoob_centrais(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  escopo text NOT NULL DEFAULT 'leitura'
    CHECK (escopo IN ('leitura', 'gestao')),
  granted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  granted_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  revoked_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Um vinculo ativo por pessoa e Central; o historico revogado convive na mesma tabela.
CREATE UNIQUE INDEX IF NOT EXISTS uq_sicoob_central_members_ativo
  ON public.sicoob_central_members (central_id, user_id)
  WHERE revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS sicoob_central_members_user_idx
  ON public.sicoob_central_members (user_id)
  WHERE revoked_at IS NULL;

CREATE OR REPLACE FUNCTION public.sicoob_central_member_touch()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS sicoob_central_members_touch ON public.sicoob_central_members;
CREATE TRIGGER sicoob_central_members_touch
  BEFORE UPDATE ON public.sicoob_central_members
  FOR EACH ROW EXECUTE FUNCTION public.sicoob_central_member_touch();

-- Centrais que a sessao atual pode ler.
CREATE OR REPLACE FUNCTION public.sicoob_central_ids_of(_user_id uuid DEFAULT auth.uid())
RETURNS uuid[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  SELECT coalesce(array_agg(m.central_id), '{}'::uuid[])
    FROM public.sicoob_central_members m
   WHERE m.user_id = _user_id
     AND m.revoked_at IS NULL;
$function$;

CREATE OR REPLACE FUNCTION public.sicoob_current_actor_is_central()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  SELECT auth.uid() IS NOT NULL
     AND cardinality(public.sicoob_central_ids_of(auth.uid())) > 0;
$function$;

CREATE OR REPLACE FUNCTION public.sicoob_actor_manages_central(_user_id uuid, _central_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  SELECT EXISTS (
    SELECT 1
      FROM public.sicoob_central_members m
     WHERE m.user_id = _user_id
       AND m.central_id = _central_id
       AND m.escopo = 'gestao'
       AND m.revoked_at IS NULL
  );
$function$;

REVOKE ALL ON FUNCTION public.sicoob_central_ids_of(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.sicoob_current_actor_is_central() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.sicoob_actor_manages_central(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sicoob_central_ids_of(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.sicoob_current_actor_is_central() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.sicoob_actor_manages_central(uuid, uuid) TO authenticated, service_role;

ALTER TABLE public.sicoob_central_members ENABLE ROW LEVEL SECURITY;

-- Le a propria linha; administracao e quem gere a Central leem todas.
DROP POLICY IF EXISTS sicoob_central_members_select ON public.sicoob_central_members;
CREATE POLICY sicoob_central_members_select ON public.sicoob_central_members
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.has_role(auth.uid(), 'admin')
    OR public.sicoob_actor_manages_central(auth.uid(), central_id)
  );

-- Quem concede vinculo: administracao da Promo ou gestao da propria Central.
DROP POLICY IF EXISTS sicoob_central_members_insert ON public.sicoob_central_members;
CREATE POLICY sicoob_central_members_insert ON public.sicoob_central_members
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_role(auth.uid(), 'admin')
    OR public.sicoob_actor_manages_central(auth.uid(), central_id)
  );

DROP POLICY IF EXISTS sicoob_central_members_update ON public.sicoob_central_members;
CREATE POLICY sicoob_central_members_update ON public.sicoob_central_members
  FOR UPDATE TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR public.sicoob_actor_manages_central(auth.uid(), central_id)
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'admin')
    OR public.sicoob_actor_manages_central(auth.uid(), central_id)
  );

-- Vinculo nao se apaga: revoga-se (preserva a prova de quem enxergava o que).
DROP POLICY IF EXISTS sicoob_central_members_delete ON public.sicoob_central_members;
CREATE POLICY sicoob_central_members_delete ON public.sicoob_central_members
  FOR DELETE TO authenticated
  USING (false);

GRANT SELECT, INSERT, UPDATE ON public.sicoob_central_members TO authenticated;
REVOKE ALL ON public.sicoob_central_members FROM anon;

COMMENT ON TABLE public.sicoob_central_members IS
  'SIC-002: vinculo explicito pessoa <-> Central com escopo de leitura ou gestao. Revoga-se, nao se apaga.';

-- Visao consolidada que a Central precisa: total por Singular, sem descer a PA nem a pessoa.
CREATE OR REPLACE FUNCTION public.sicoob_central_panel(
  p_central_id uuid,
  p_from date DEFAULT (date_trunc('month', now() - interval '2 months'))::date,
  p_to date DEFAULT now()::date
)
RETURNS TABLE (
  cooperativa_id uuid,
  cooperativa_nome text,
  pedidos integer,
  valor_total numeric,
  aprovados integer,
  valor_aprovado numeric,
  ultimo_pedido_em timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'sicoob_central_panel: sessao obrigatoria' USING ERRCODE = '28000';
  END IF;

  IF NOT (p_central_id = ANY (public.sicoob_central_ids_of(v_uid))) THEN
    RAISE EXCEPTION 'sicoob_central_panel: sem vinculo com a Central' USING ERRCODE = '42501';
  END IF;

  IF p_to < p_from THEN
    RAISE EXCEPTION 'sicoob_central_panel: periodo invertido' USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  SELECT s.id,
         s.nome,
         coalesce(count(o.id), 0)::integer,
         coalesce(sum(o.total_amount), 0),
         coalesce(count(o.id) FILTER (
           WHERE o.status IN ('manager_approved', 'sent_to_logistic', 'delivered', 'completed')
         ), 0)::integer,
         coalesce(sum(o.total_amount) FILTER (
           WHERE o.status IN ('manager_approved', 'sent_to_logistic', 'delivered', 'completed')
         ), 0),
         max(o.created_at)
    FROM public.cooperativas s
    LEFT JOIN public.sicoob_orders o
      ON o.cooperative_id = s.id
     AND o.created_at >= p_from::timestamptz
     AND o.created_at < (p_to + 1)::timestamptz
   WHERE s.central_id = p_central_id
   GROUP BY s.id, s.nome
   ORDER BY coalesce(sum(o.total_amount), 0) DESC, s.nome;
END;
$function$;

REVOKE ALL ON FUNCTION public.sicoob_central_panel(uuid, date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sicoob_central_panel(uuid, date, date) TO authenticated, service_role;

-- Concessao e revogacao. Revogar e soft: a prova de quem enxergava o que fica no banco.
CREATE OR REPLACE FUNCTION public.sicoob_grant_central_member(
  p_central_id uuid,
  p_user_id uuid,
  p_escopo text DEFAULT 'leitura'
)
RETURNS public.sicoob_central_members
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_row public.sicoob_central_members%ROWTYPE;
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'sicoob_grant_central_member: sessao obrigatoria' USING ERRCODE = '28000';
  END IF;

  IF NOT (public.has_role(v_uid, 'admin') OR public.sicoob_actor_manages_central(v_uid, p_central_id)) THEN
    RAISE EXCEPTION 'sicoob_grant_central_member: sem permissao na Central' USING ERRCODE = '42501';
  END IF;

  IF p_escopo NOT IN ('leitura', 'gestao') THEN
    RAISE EXCEPTION 'sicoob_grant_central_member: escopo invalido' USING ERRCODE = '22023';
  END IF;

  IF p_user_id = v_uid THEN
    RAISE EXCEPTION 'sicoob_grant_central_member: nao conceda a si mesmo' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.sicoob_central_members (central_id, user_id, escopo, granted_by)
  VALUES (p_central_id, p_user_id, p_escopo, v_uid)
  ON CONFLICT (central_id, user_id) WHERE revoked_at IS NULL
  DO UPDATE SET escopo = EXCLUDED.escopo, granted_by = EXCLUDED.granted_by
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sicoob_revoke_central_member(p_member_id uuid)
RETURNS public.sicoob_central_members
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_row public.sicoob_central_members%ROWTYPE;
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'sicoob_revoke_central_member: sessao obrigatoria' USING ERRCODE = '28000';
  END IF;

  SELECT * INTO v_row FROM public.sicoob_central_members WHERE id = p_member_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'sicoob_revoke_central_member: vinculo inexistente' USING ERRCODE = 'P0002';
  END IF;

  IF NOT (public.has_role(v_uid, 'admin') OR public.sicoob_actor_manages_central(v_uid, v_row.central_id)) THEN
    RAISE EXCEPTION 'sicoob_revoke_central_member: sem permissao na Central' USING ERRCODE = '42501';
  END IF;

  IF v_row.revoked_at IS NOT NULL THEN
    RETURN v_row;
  END IF;

  UPDATE public.sicoob_central_members
     SET revoked_at = now(), revoked_by = v_uid
   WHERE id = p_member_id
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$function$;

REVOKE ALL ON FUNCTION public.sicoob_grant_central_member(uuid, uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.sicoob_revoke_central_member(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sicoob_grant_central_member(uuid, uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.sicoob_revoke_central_member(uuid) TO authenticated, service_role;

COMMENT ON FUNCTION public.sicoob_central_panel(uuid, date, date) IS
  'SIC-002: total por Singular de uma Central, apenas para quem tem vinculo ativo com ela.';
COMMENT ON FUNCTION public.sicoob_grant_central_member(uuid, uuid, text) IS
  'SIC-002: concede ou atualiza o vinculo pessoa <-> Central.';
COMMENT ON FUNCTION public.sicoob_revoke_central_member(uuid) IS
  'SIC-002: revoga o vinculo sem apagar o historico.';
