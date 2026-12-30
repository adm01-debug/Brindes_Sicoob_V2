-- Estrutura minima para provar quem pode ler o resumo de acesso a dado pessoal.
CREATE SCHEMA IF NOT EXISTS auth;

CREATE TABLE auth.users (id uuid PRIMARY KEY);
INSERT INTO auth.users (id) VALUES
  ('11111111-1111-1111-1111-111111111111'),
  ('22222222-2222-2222-2222-222222222222'),
  ('33333333-3333-3333-3333-333333333333');

CREATE OR REPLACE FUNCTION auth.uid()
RETURNS uuid
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

CREATE TABLE public.profiles (id uuid PRIMARY KEY REFERENCES auth.users(id));
INSERT INTO public.profiles (id) VALUES
  ('11111111-1111-1111-1111-111111111111'),
  ('22222222-2222-2222-2222-222222222222'),
  ('33333333-3333-3333-3333-333333333333');

-- Admin = quem esta aqui; dev = quem esta em is_dev abaixo; o terceiro e comum.
CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(_user_id = '11111111-1111-1111-1111-111111111111'::uuid, false)
$$;

CREATE OR REPLACE FUNCTION public.is_dev(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(_user_id = '22222222-2222-2222-2222-222222222222'::uuid, false)
$$;

CREATE TABLE public.sensitive_access_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  user_email text,
  table_name text NOT NULL,
  access_time timestamptz NOT NULL DEFAULT now(),
  user_agent text,
  purpose text
);
INSERT INTO public.sensitive_access_logs (user_email, table_name, access_time) VALUES
  ('admin@promo.test', 'customers', now()),
  ('dev@promo.test', 'customers', now() - interval '1 day'),
  ('outro@promo.test', 'quote_items', now() - interval '2 day');

-- A policy da tabela ja usa has_role(auth.uid(), 'admin'|'dev'); mesma checagem
-- que a funcao passou a fazer.
CREATE TYPE public.app_role AS ENUM ('admin', 'dev', 'user');

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(
    (_role = 'admin' AND _user_id = '11111111-1111-1111-1111-111111111111'::uuid)
    OR (_role = 'dev' AND _user_id = '22222222-2222-2222-2222-222222222222'::uuid),
    false
  )
$$;

ALTER TABLE public.sensitive_access_logs ENABLE ROW LEVEL SECURITY;
