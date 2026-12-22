-- Resgatado de banco Docker orfao (esquema b9428d155e41); NAO e migration.
-- Itens: POLICY:legacy_budgets_global
-- Origem: d500ee6127a2/postgres

CREATE POLICY legacy_budgets_global ON public.pa_budgets TO authenticated USING (true);

