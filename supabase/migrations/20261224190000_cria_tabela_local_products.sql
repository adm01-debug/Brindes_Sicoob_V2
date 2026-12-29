-- ORF-A-01 / importacao em massa de produtos: base local de produtos no banco oficial.
-- Decisao do dono (24/12/2026): opcao A de PENDENCIAS.md (importacao em massa) -- criar
-- a tabela no banco oficial e apontar a importacao por planilha para ela, em vez de
-- liberar escrita no catalogo externo (doufsxqlfjyuvxuezpln, somente leitura por codigo).
--
-- Medido em producao (cfmzkthhgliqelozlmwu, somente leitura, 24/12/2026, PostgREST anonimo):
--   * GET /rest/v1/products       -> 404 PGRST205 (tabela nao existe);
--   * GET /rest/v1/local_products -> 404 PGRST205 (tabela nao existe).
--
-- Nome local_products, e nao products, de proposito: o catalogo mestre se chama products
-- no projeto externo; uma tabela homonima aqui faria um .from('products') errado no client
-- interno devolver vazio em vez de erro (scripts/db/check-runtime-refs.mjs ignora o client
-- externo pelo nome).
--
-- Colunas seguem o contrato da importacao viva (BulkImportRow, src/hooks/useProductRegistration.ts)
-- com os nomes do catalogo (sale_price, is_active, primary_image_url, price_updated_at --
-- docs/agentes/regras-dominio.md). supplier_id/category_id sao ids do catalogo externo:
-- texto, sem FK. sku e UNIQUE NOT NULL para o upsert onConflict 'sku' do PostgREST.
--
-- Acesso: base de cadastro do admin. Leitura e escrita so para supervisor ou acima
-- (public.is_supervisor_or_above, o helper de edicao de catalogo em docs/RBAC_HELPERS.md),
-- o mesmo papel do AdminRoute que protege /admin/cadastros. Sem anon.
--
-- Down:
--   DROP TABLE IF EXISTS public.local_products;
--   DROP FUNCTION IF EXISTS public.set_local_products_updated_at();

CREATE TABLE IF NOT EXISTS public.local_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sku text NOT NULL CHECK (length(btrim(sku)) BETWEEN 1 AND 50),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 300),
  sale_price numeric NOT NULL DEFAULT 0 CHECK (sale_price >= 0),
  cost_price numeric CHECK (cost_price IS NULL OR cost_price >= 0),
  supplier_id text,
  supplier_name text,
  category_id text,
  category_name text,
  description text,
  brand text,
  model text,
  weight_grams numeric CHECK (weight_grams IS NULL OR weight_grams >= 0),
  colors text[] NOT NULL DEFAULT '{}'::text[],
  materials text[] NOT NULL DEFAULT '{}'::text[],
  images text[] NOT NULL DEFAULT '{}'::text[],
  primary_image_url text,
  stock_quantity integer NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  min_quantity integer NOT NULL DEFAULT 1 CHECK (min_quantity >= 1),
  is_active boolean NOT NULL DEFAULT true,
  price_updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT local_products_sku_key UNIQUE (sku)
);

COMMENT ON TABLE public.local_products IS
  'Base local de produtos importados por planilha em /admin/cadastros (decisao do dono, 24/12/2026). Nao substitui o catalogo mestre externo, que segue somente leitura.';

CREATE INDEX IF NOT EXISTS idx_local_products_created_at
  ON public.local_products (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_local_products_name_ativos
  ON public.local_products (name) WHERE is_active;

CREATE OR REPLACE FUNCTION public.set_local_products_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $function$
BEGIN
  NEW.updated_at := now();
  -- Autoria fixa: a policy de UPDATE nao amarra created_by, entao o trigger preserva.
  NEW.created_by := OLD.created_by;
  IF NEW.sale_price IS DISTINCT FROM OLD.sale_price THEN
    NEW.price_updated_at := now();
  END IF;
  RETURN NEW;
END
$function$;

REVOKE ALL ON FUNCTION public.set_local_products_updated_at() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_local_products_updated_at ON public.local_products;
CREATE TRIGGER trg_local_products_updated_at
  BEFORE UPDATE ON public.local_products
  FOR EACH ROW EXECUTE FUNCTION public.set_local_products_updated_at();

ALTER TABLE public.local_products ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.local_products FROM PUBLIC;
REVOKE ALL ON TABLE public.local_products FROM anon;
REVOKE ALL ON TABLE public.local_products FROM authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.local_products TO authenticated;
GRANT ALL ON TABLE public.local_products TO service_role;

DROP POLICY IF EXISTS "local_products_select_supervisor" ON public.local_products;
CREATE POLICY "local_products_select_supervisor"
  ON public.local_products FOR SELECT TO authenticated
  USING (public.is_supervisor_or_above((SELECT auth.uid())));

DROP POLICY IF EXISTS "local_products_insert_supervisor" ON public.local_products;
CREATE POLICY "local_products_insert_supervisor"
  ON public.local_products FOR INSERT TO authenticated
  WITH CHECK (
    public.is_supervisor_or_above((SELECT auth.uid()))
    AND created_by = (SELECT auth.uid())
  );

DROP POLICY IF EXISTS "local_products_update_supervisor" ON public.local_products;
CREATE POLICY "local_products_update_supervisor"
  ON public.local_products FOR UPDATE TO authenticated
  USING (public.is_supervisor_or_above((SELECT auth.uid())))
  WITH CHECK (public.is_supervisor_or_above((SELECT auth.uid())));

DROP POLICY IF EXISTS "local_products_delete_supervisor" ON public.local_products;
CREATE POLICY "local_products_delete_supervisor"
  ON public.local_products FOR DELETE TO authenticated
  USING (public.is_supervisor_or_above((SELECT auth.uid())));
