
SET session_replication_role = replica;
CREATE SCHEMA IF NOT EXISTS public;
CREATE TYPE public.app_role AS ENUM ('dev','supervisor','admin','manager','seller');
CREATE TABLE public.user_roles (user_id uuid NOT NULL, role public.app_role NOT NULL, PRIMARY KEY (user_id, role));
CREATE TABLE public.profiles (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid UNIQUE NOT NULL, is_active boolean DEFAULT true, deleted_at timestamptz);
CREATE SCHEMA IF NOT EXISTS auth;
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claims', true)::jsonb ->> 'sub', '')::uuid $$;
CREATE OR REPLACE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT coalesce(nullif(current_setting('request.jwt.claims', true)::jsonb ->> 'role', ''), current_user) $$;

CREATE FUNCTION public.sicoob_actor_is_active(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT _user_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.profiles p
       WHERE (p.user_id = _user_id OR p.id = _user_id)
         AND p.is_active IS TRUE
         AND p.deleted_at IS NULL
    );
$$;

-- Papel cru, sem a trava de auto-consulta do helper de produção: aqui queremos
-- saber se o desligado ainda carrega o papel, independente de `auth.uid()`.
CREATE FUNCTION public.var020_tem_papel_de_supervisor(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = 'public' AS $$
  SELECT _user_id IS NOT NULL
     AND EXISTS (
       SELECT 1 FROM public.user_roles
        WHERE user_id = _user_id
          AND role IN ('dev'::public.app_role,'supervisor'::public.app_role,
                       'admin'::public.app_role,'manager'::public.app_role)
     );
$$;

-- Stub fiel ao comportamento de produção: a única diferença desejada nesta
-- simulação é a falta da checagem de vínculo ativo dentro dos `can_*`.
CREATE OR REPLACE FUNCTION public.is_supervisor_or_above(_user_id uuid DEFAULT auth.uid())
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = 'public' AS $$
  SELECT _user_id IS NOT NULL
     AND (auth.role() = 'service_role' OR _user_id = auth.uid())
     AND public.var020_tem_papel_de_supervisor(_user_id)
$$;

CREATE FUNCTION public.can_view_telemetry(_user_id uuid DEFAULT auth.uid())
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT public.is_supervisor_or_above(_user_id)
$$;

CREATE FUNCTION public.can_view_connections(_user_id uuid DEFAULT auth.uid())
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT public.is_supervisor_or_above(_user_id)
$$;

CREATE FUNCTION public.can_manage_connections(_user_id uuid DEFAULT auth.uid())
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT public.is_supervisor_or_above(_user_id)
$$;


INSERT INTO public.profiles (user_id, is_active) VALUES
  ('11111111-1111-4111-8111-111111111111', true),
  ('22222222-2222-4222-8222-222222222222', false);
INSERT INTO public.user_roles (user_id, role) VALUES
  ('11111111-1111-4111-8111-111111111111', 'supervisor'),
  ('22222222-2222-4222-8222-222222222222', 'supervisor');
RESET session_replication_role;
CREATE FUNCTION public.var020_gate_sem_vinculo(_user_id uuid DEFAULT auth.uid())
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT public.is_supervisor_or_above(_user_id)
$$;

GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;
