-- QA-14: pré-condições mínimas para provar, em PostgreSQL descartável, as RPCs
-- reais de aprovação pública e conversão. Só modela as colunas que as RPCs
-- leem/escrevem; o resto do schema não participa da jornada.
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
-- O schema simulado não carrega as migrations de RLS; os atores só precisam
-- alcançar as RPCs security definer.
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;
GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated, service_role;
CREATE SCHEMA auth;
CREATE TABLE auth.users (id uuid PRIMARY KEY);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid $$;

CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
  AS $$SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid$$;

CREATE TABLE public.cooperativas (id uuid PRIMARY KEY, nome text, is_active boolean DEFAULT true);
CREATE TABLE public.postos_atendimento (id uuid PRIMARY KEY, cooperativa_id uuid, is_active boolean DEFAULT true);

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY, user_id uuid, is_active boolean DEFAULT true, deleted_at timestamptz,
  pa_id uuid, cooperativa_id uuid, singular_id uuid
);
CREATE TABLE public.user_roles (user_id uuid, role text);
CREATE FUNCTION public.has_role(_user_id uuid, _role text) RETURNS boolean LANGUAGE sql STABLE
  AS $$SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)$$;

-- `quotes.status` em produção é text (o enum histórico foi promovido);
-- o simulador mantém o mesmo tipo para não divergir da RPC real.
CREATE TABLE public.quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_number text NOT NULL UNIQUE, client_id uuid,
  seller_id uuid REFERENCES auth.users(id), status text NOT NULL DEFAULT 'draft',
  client_name text, client_email text, client_phone text, client_company text, client_cnpj text,
  subtotal numeric(12,2) DEFAULT 0, real_subtotal numeric(12,2),
  discount_percent numeric(5,2) DEFAULT 0, discount_amount numeric(12,2) DEFAULT 0,
  total numeric(12,2) DEFAULT 0, notes text, internal_notes text, valid_until date,
  shipping_type text, shipping_cost numeric(12,2) DEFAULT 0,
  payment_terms text, delivery_time text, negotiation_markup_percent numeric(5,2) DEFAULT 0,
  pa_id uuid, singular_id uuid, deleted_at timestamptz, is_latest_version boolean NOT NULL DEFAULT true,
  client_response text, client_response_at timestamptz, client_response_notes text,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.quote_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), quote_id uuid NOT NULL REFERENCES public.quotes(id) ON DELETE CASCADE,
  product_id text, product_name text NOT NULL, product_sku text, product_image_url text,
  source_variant_id text, source_variant_sku text, color_name text, color_hex text, size_code text,
  quantity integer NOT NULL DEFAULT 1, unit_price numeric(10,2) NOT NULL DEFAULT 0, notes text,
  sort_order integer DEFAULT 0, display_order integer, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.quote_item_personalizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), quote_item_id uuid NOT NULL REFERENCES public.quote_items(id) ON DELETE CASCADE,
  technique_id uuid, total_cost numeric(12,2) DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.quote_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), quote_id uuid REFERENCES public.quotes(id),
  user_id uuid, action text, description text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.quote_approval_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), quote_id text NOT NULL,
  token text NOT NULL UNIQUE, seller_id uuid NOT NULL REFERENCES auth.users(id),
  client_name text, client_email text, status text NOT NULL DEFAULT 'active',
  expires_at timestamptz, viewed_at timestamptz, responded_at timestamptz,
  response text, response_notes text, signer_name text, signer_document text, signer_ip text,
  signer_user_agent text, signature_hash text, signed_at timestamptz, signature_data_url text,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.sicoob_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cooperative_id uuid REFERENCES public.cooperativas(id), pa_id uuid REFERENCES public.postos_atendimento(id),
  created_by uuid, status text NOT NULL DEFAULT 'draft', total_amount numeric(12,2) DEFAULT 0,
  notes text, delivery_address text, tracking_code text,
  consolidation_id uuid, order_number text NOT NULL DEFAULT ('SIC-' || upper(substring(gen_random_uuid()::text, 1, 8))),
  approval_policy_id uuid, approval_policy_version text, approval_policy_snapshot jsonb,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.sicoob_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid REFERENCES public.sicoob_orders(id) ON DELETE CASCADE,
  product_id uuid, product_name text NOT NULL, quantity integer NOT NULL DEFAULT 1,
  unit_price numeric(12,2) NOT NULL, total_price numeric(12,2) NOT NULL,
  product_image_url text, product_sku text, color_name text, color_hex text, variant_id uuid,
  variant_sku text, size_code text, personalization_snapshot jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.sicoob_order_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid REFERENCES public.sicoob_orders(id) ON DELETE CASCADE,
  user_id uuid, previous_status text, new_status text NOT NULL, comment text,
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.cooperativas (id, nome) VALUES ('44444444-4444-4444-8444-444444444441', 'Cooperativa QA');
INSERT INTO auth.users (id) VALUES ('11111111-1111-4111-8111-111111111111'), ('11111111-1111-4111-8111-111111111112');
-- `cooperativas` referencia `profiles`; o posto entra depois do perfil.
DELETE FROM public.postos_atendimento;
INSERT INTO public.profiles (id, user_id, pa_id, cooperativa_id, singular_id) VALUES
  ('11111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', '44444444-4444-4444-8444-444444444442', '44444444-4444-4444-8444-444444444441', '22222222-2222-4222-8222-222222222222'),
  ('11111111-1111-4111-8111-111111111112', '11111111-1111-4111-8111-111111111112', '44444444-4444-4444-8444-444444444442', '44444444-4444-4444-8444-444444444441', '22222222-2222-4222-8222-222222222222');
INSERT INTO public.postos_atendimento (id, cooperativa_id) VALUES ('44444444-4444-4444-8444-444444444442', '44444444-4444-4444-8444-444444444441');
INSERT INTO public.user_roles (user_id, role) VALUES
  ('11111111-1111-4111-8111-111111111111', 'seller'), ('11111111-1111-4111-8111-111111111112', 'seller');

-- Orçamento enviado: 10 x 100,00 = 1.000,00 de mercadoria + 100,00 de
-- personalização = 1.100,00 de base; markup 10% = 110,00; subtotal 1.210,00;
-- desconto 5% = 60,50; frete FOB 200,00; total brl-v1 = 1.349,50.
INSERT INTO public.quotes (id, quote_number, seller_id, status, client_name, client_email, subtotal, real_subtotal,
  discount_percent, discount_amount, total, valid_until, shipping_type, shipping_cost,
  negotiation_markup_percent, pa_id, singular_id)
VALUES ('33333333-3333-4333-8333-333333333301', 'ORC-QA14-0001', '11111111-1111-4111-8111-111111111111', 'sent',
  'Cliente QA', 'cliente@qa.test', 1210.00, 1100.00, 5.00, 60.50, 1349.50, CURRENT_DATE + 7, 'fob', 200.00, 10.00,
  '44444444-4444-4444-8444-444444444442', '22222222-2222-4222-8222-222222222222');

INSERT INTO public.quote_items (id, quote_id, product_name, product_sku, quantity, unit_price, sort_order)
VALUES ('55555555-5555-4555-8555-555555555501', '33333333-3333-4333-8333-333333333301', 'Caneca QA', 'SKU-QA14', 10, 100.00, 1);
INSERT INTO public.quote_item_personalizations (quote_item_id, total_cost)
VALUES ('55555555-5555-4555-8555-555555555501', 100.00);

INSERT INTO public.quote_approval_tokens (quote_id, token, seller_id, expires_at) VALUES
  ('33333333-3333-4333-8333-333333333301', 'qa14-token-aprovacao-assinada-0001', '11111111-1111-4111-8111-111111111111', now() + interval '7 days'),
  ('33333333-3333-4333-8333-333333333301', 'qa14-token-expirado-smoke', '11111111-1111-4111-8111-111111111111', now() - interval '1 day'),
  ('33333333-3333-4333-8333-333333333301', 'qa14-token-seller-trocado-smoke', '11111111-1111-4111-8111-111111111112', now() + interval '7 days');