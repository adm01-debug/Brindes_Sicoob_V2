-- Fixture do SIC-113: funcoes, policies e o trigger de desconto copiados de
-- producao (cfmzkthhgliqelozlmwu, SELECT em 26/12/2026); tabelas reduzidas as
-- colunas usadas e policies reduzidas aos papeis testados (mais restritas que as
-- vivas). O push e substituido por um no-op.
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS
  $$ select nullif(current_setting('request.jwt.claim.role', true), '') $$;
GRANT USAGE ON SCHEMA auth, public TO anon, authenticated, service_role;

CREATE TYPE public.app_role AS ENUM
  ('admin','dev','manager','supervisor','vendedor','gerente_pa','gestor_compras','comprador_singular','comprador_pac');
CREATE TABLE public.profiles(id uuid DEFAULT gen_random_uuid(), user_id uuid PRIMARY KEY, full_name text,
  is_active boolean DEFAULT true, deleted_at timestamptz, cooperativa_id uuid, pa_id uuid);
CREATE TABLE public.user_roles(user_id uuid, role public.app_role);
CREATE TABLE public.organization_members(organization_id uuid, user_id uuid);
CREATE TABLE public.quotes(id uuid PRIMARY KEY, quote_number text, seller_id uuid, organization_id uuid,
  singular_id uuid, pa_id uuid, deleted_at timestamptz, negotiation_markup_percent numeric, real_discount_percent numeric);
CREATE TABLE public.orders(id uuid PRIMARY KEY, seller_id uuid, organization_id uuid);
CREATE TABLE public.sicoob_orders(id uuid PRIMARY KEY, created_by uuid, cooperative_id uuid, pa_id uuid);
CREATE TABLE public.discount_approval_requests(id uuid PRIMARY KEY, quote_id uuid NOT NULL, seller_id uuid NOT NULL,
  requested_discount_percent numeric NOT NULL, max_allowed_percent numeric NOT NULL,
  status text NOT NULL DEFAULT 'pending', admin_notes text);
CREATE TABLE public.admin_audit_log(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL,
  action text NOT NULL, resource_type text NOT NULL, resource_id text, details jsonb DEFAULT '{}');
CREATE TABLE public.quote_comments(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), quote_id text NOT NULL,
  user_id uuid NOT NULL, parent_id uuid, content text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.order_comments(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL,
  author_id uuid NOT NULL, content text NOT NULL, is_internal boolean NOT NULL DEFAULT false);
CREATE TABLE public.sicoob_order_comments(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL,
  author_id uuid NOT NULL, content text NOT NULL, is_internal boolean NOT NULL DEFAULT false);
CREATE TABLE public.workspace_notifications(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL,
  title text NOT NULL, message text NOT NULL, type text NOT NULL DEFAULT 'info',
  category text NOT NULL DEFAULT 'system', is_read boolean NOT NULL DEFAULT false, action_url text,
  metadata jsonb DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now());

CREATE FUNCTION public.sicoob_actor_is_active(_user_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $f$
  SELECT _user_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.profiles p
    WHERE (p.user_id = _user_id OR p.id = _user_id) AND p.is_active IS TRUE AND p.deleted_at IS NULL);
$f$;
CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $f$
  SELECT public.sicoob_actor_is_active(_user_id)
    AND EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = _user_id AND ur.role = _role);
$f$;
CREATE FUNCTION public.is_admin(_user_id uuid DEFAULT auth.uid()) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $f$
  SELECT public.sicoob_actor_is_active(_user_id) AND EXISTS (SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = _user_id AND ur.role IN ('admin'::public.app_role,'dev'::public.app_role,'supervisor'::public.app_role));
$f$;
CREATE FUNCTION public.is_admin_strict(_user_id uuid DEFAULT auth.uid()) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = 'admin'::public.app_role)
$f$;
CREATE FUNCTION public.is_manager_or_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role IN ('admin','manager'))
$f$;
CREATE FUNCTION public.can_view_all_sales(_user_id uuid DEFAULT auth.uid()) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
  SELECT _user_id IS NOT NULL AND (auth.role() = 'service_role' OR _user_id = auth.uid())
    AND (public.is_admin_strict(_user_id) OR public.has_role(_user_id, 'manager'::public.app_role)
      OR public.has_role(_user_id, 'dev'::public.app_role))
$f$;
CREATE FUNCTION public.get_user_org_ids(_user_id uuid) RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
  SELECT organization_id FROM public.organization_members
   WHERE user_id = _user_id AND _user_id IS NOT NULL AND (auth.role() = 'service_role' OR _user_id = auth.uid())
$f$;
CREATE FUNCTION public.sicoob_actor_can_manage_fulfillment(p_actor_id uuid, p_order_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog', 'public' AS $f$
  SELECT p_actor_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.sicoob_orders order_row
    WHERE order_row.id = p_order_id AND (
      order_row.created_by = p_actor_id
      OR EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p_actor_id
                  AND r.role::text IN ('admin','manager','dev','supervisor'))
      OR (EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p_actor_id
                   AND r.role::text IN ('gestor_compras','comprador_singular'))
          AND EXISTS (SELECT 1 FROM public.profiles p WHERE (p.user_id = p_actor_id OR p.id = p_actor_id)
                       AND p.is_active IS TRUE AND p.deleted_at IS NULL AND p.cooperativa_id = order_row.cooperative_id))
      OR (EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p_actor_id
                   AND r.role::text IN ('gerente_pa','comprador_pac'))
          AND EXISTS (SELECT 1 FROM public.profiles p WHERE (p.user_id = p_actor_id OR p.id = p_actor_id)
                       AND p.is_active IS TRUE AND p.deleted_at IS NULL AND p.pa_id = order_row.pa_id))
    )
  );
$f$;

CREATE FUNCTION public.trg_workspace_notification_push() RETURNS trigger
LANGUAGE plpgsql AS $f$ BEGIN RETURN NULL; END; $f$;
CREATE TRIGGER trg_workspace_notification_push AFTER INSERT ON public.workspace_notifications
  FOR EACH ROW EXECUTE FUNCTION public.trg_workspace_notification_push();

CREATE FUNCTION public.notify_discount_approval_request() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE seller_name TEXT; quote_num TEXT; admin_user RECORD;
BEGIN
  IF TG_OP = 'INSERT' AND NEW.status = 'pending' THEN
    SELECT full_name INTO seller_name FROM public.profiles WHERE user_id = NEW.seller_id;
    SELECT quote_number INTO quote_num FROM public.quotes WHERE id = NEW.quote_id;
    FOR admin_user IN SELECT ur.user_id FROM public.user_roles ur WHERE ur.role = 'admin' LOOP
      INSERT INTO public.workspace_notifications (user_id, title, message, type, category, action_url)
      VALUES (admin_user.user_id, '⚠️ Desconto acima do limite', COALESCE(seller_name, 'Vendedor') || ' solicitou '
        || NEW.requested_discount_percent || '%', 'warning', 'quotes', '/admin/aprovacoes-desconto');
    END LOOP;
  END IF;
  RETURN NEW;
END; $function$;
CREATE TRIGGER notify_discount_approval_trigger AFTER INSERT OR UPDATE ON public.discount_approval_requests
  FOR EACH ROW EXECUTE FUNCTION public.notify_discount_approval_request();

ALTER TABLE public.quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sicoob_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quote_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sicoob_order_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY q_sel ON public.quotes FOR SELECT TO authenticated USING (deleted_at IS NULL AND (
  public.can_view_all_sales()
  OR (public.has_role((SELECT auth.uid()), 'supervisor') AND (organization_id IS NULL
      OR organization_id IN (SELECT public.get_user_org_ids((SELECT auth.uid())))))
  OR public.has_role((SELECT auth.uid()), 'admin') OR public.has_role((SELECT auth.uid()), 'dev')
  OR seller_id = (SELECT auth.uid())));
CREATE POLICY o_sel ON public.orders FOR SELECT TO authenticated USING (
  public.can_view_all_sales()
  OR (public.has_role((SELECT auth.uid()), 'supervisor') AND (organization_id IS NULL
      OR organization_id IN (SELECT public.get_user_org_ids((SELECT auth.uid())))))
  OR seller_id = (SELECT auth.uid()));
CREATE POLICY so_sel ON public.sicoob_orders FOR SELECT TO authenticated USING (
  public.is_admin((SELECT auth.uid())) OR public.sicoob_actor_can_manage_fulfillment((SELECT auth.uid()), id));
CREATE POLICY qc_sel ON public.quote_comments FOR SELECT TO authenticated USING (
  public.is_manager_or_admin()
  OR EXISTS (SELECT 1 FROM public.quotes q WHERE q.id::text = quote_comments.quote_id AND q.seller_id = (SELECT auth.uid()))
  OR user_id = (SELECT auth.uid()) OR public.is_admin((SELECT auth.uid())));
CREATE POLICY qc_ins ON public.quote_comments FOR INSERT TO authenticated WITH CHECK (
  user_id = (SELECT auth.uid()) AND (public.can_view_all_sales() OR EXISTS (
    SELECT 1 FROM public.quotes q WHERE q.id::text = quote_comments.quote_id AND (q.seller_id = (SELECT auth.uid())
      OR (public.has_role((SELECT auth.uid()), 'supervisor') AND (q.organization_id IS NULL
          OR q.organization_id IN (SELECT public.get_user_org_ids((SELECT auth.uid())))))))));
CREATE POLICY oc_sel ON public.order_comments FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_comments.order_id));
CREATE POLICY oc_ins ON public.order_comments FOR INSERT TO authenticated WITH CHECK (author_id = (SELECT auth.uid()));
CREATE POLICY soc_sel ON public.sicoob_order_comments FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.sicoob_orders o WHERE o.id = sicoob_order_comments.order_id));
CREATE POLICY soc_ins ON public.sicoob_order_comments FOR INSERT TO authenticated WITH CHECK (
  author_id = (SELECT auth.uid()) AND EXISTS (SELECT 1 FROM public.sicoob_orders o WHERE o.id = sicoob_order_comments.order_id));
CREATE POLICY wn_ins ON public.workspace_notifications FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY wn_sel ON public.workspace_notifications FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY aud_ins ON public.admin_audit_log FOR INSERT TO authenticated WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'));
GRANT SELECT, INSERT ON ALL TABLES IN SCHEMA public TO authenticated;
