-- ADM-39: recomendacoes por ramo de atividade editaveis pelo admin.
-- Antes disso a curadoria vivia em src/lib/bi/industryRecommendations.ts e
-- trocar uma sugestao exigia deploy. A constante continua sendo o seed e o
-- fallback quando a tabela esta vazia ou indisponivel.

CREATE TABLE IF NOT EXISTS public.industry_recommendations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ramo text NOT NULL,
  aliases text[] NOT NULL DEFAULT '{}',
  categories text[] NOT NULL DEFAULT '{}',
  rationale text NOT NULL DEFAULT '',
  is_fallback boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT industry_recommendations_ramo_unico UNIQUE (ramo)
);

CREATE TABLE IF NOT EXISTS public.industry_recommendation_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recommendation_id uuid NOT NULL
    REFERENCES public.industry_recommendations(id) ON DELETE CASCADE,
  position int NOT NULL DEFAULT 0,
  name text NOT NULL,
  category text NOT NULL DEFAULT '',
  price_from numeric(12,2) NOT NULL DEFAULT 0,
  price_to numeric(12,2) NOT NULL DEFAULT 0,
  reason text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS industry_recommendation_products_rec_idx
  ON public.industry_recommendation_products (recommendation_id, position);

-- Um unico fallback ativo: e o que responde quando o ramo nao tem curadoria.
CREATE UNIQUE INDEX IF NOT EXISTS industry_recommendations_um_fallback
  ON public.industry_recommendations ((is_fallback))
  WHERE is_fallback;

CREATE OR REPLACE FUNCTION public.set_updated_at_industry_recommendations()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_industry_recommendations_updated_at ON public.industry_recommendations;
CREATE TRIGGER trg_industry_recommendations_updated_at
  BEFORE UPDATE ON public.industry_recommendations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at_industry_recommendations();

ALTER TABLE public.industry_recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.industry_recommendation_products ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.industry_recommendations FROM anon;
REVOKE ALL ON public.industry_recommendation_products FROM anon;

-- Leitura: qualquer usuario autenticado (o BI consulta com sessao).
DROP POLICY IF EXISTS "industry_recs_leitura_autenticada" ON public.industry_recommendations;
CREATE POLICY "industry_recs_leitura_autenticada"
  ON public.industry_recommendations FOR SELECT TO authenticated USING (is_active OR is_fallback);

DROP POLICY IF EXISTS "industry_rec_prods_leitura_autenticada" ON public.industry_recommendation_products;
CREATE POLICY "industry_rec_prods_leitura_autenticada"
  ON public.industry_recommendation_products FOR SELECT TO authenticated USING (true);

-- Escrita: supervisor ou acima, pelo helper semantico. AGENTS.md proibe
-- has_role(auth.uid(),'admin') em policy nova; `admin` e alias legado de
-- supervisor (src/lib/roles.ts:32-36) e is_admin e alias de
-- is_supervisor_or_above (docs/RBAC_HELPERS.md:13).
DROP POLICY IF EXISTS "industry_recs_escrita_admin" ON public.industry_recommendations;
CREATE POLICY "industry_recs_escrita_admin"
  ON public.industry_recommendations FOR ALL TO authenticated
  USING (public.is_supervisor_or_above(auth.uid()))
  WITH CHECK (public.is_supervisor_or_above(auth.uid()));

DROP POLICY IF EXISTS "industry_rec_prods_escrita_admin" ON public.industry_recommendation_products;
CREATE POLICY "industry_rec_prods_escrita_admin"
  ON public.industry_recommendation_products FOR ALL TO authenticated
  USING (public.is_supervisor_or_above(auth.uid()))
  WITH CHECK (public.is_supervisor_or_above(auth.uid()));
