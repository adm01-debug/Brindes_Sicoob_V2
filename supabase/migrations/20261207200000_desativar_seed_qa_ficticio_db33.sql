-- DB-33: `seed_qa_scenario` e `provision_qa_accounts` devolviam sucesso fixo
-- sem gravar nada (20260503213627_e07b8683-...sql:49-62). A tela de Preflight
-- anunciava "cenario criado" sobre base vazia.
--
-- O seed real ja existe e grava de verdade: Edge `sicoob-seed-qa`
-- (qa_runs/qa_run_steps + dados do cenario, papel exigido: dev). O cliente
-- src/lib/qa-seed.ts passou a chamar a Edge.
--
-- Estas versoes recusam execucao para nao reintroduzir a mentira. O corpo
-- anterior continua em 20260503213627_e07b8683-...sql:49-62.

CREATE OR REPLACE FUNCTION public.seed_qa_scenario(scenario_name TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION
    'seed_qa_scenario foi desativada (DB-33): use a Edge Function sicoob-seed-qa, que grava de verdade.'
    USING ERRCODE = 'feature_not_supported',
          HINT = 'supabase.functions.invoke("sicoob-seed-qa", { body: { scenario } })';
END;
$$;

CREATE OR REPLACE FUNCTION public.provision_qa_accounts()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION
    'provision_qa_accounts foi desativada (DB-33): use a Edge Function sicoob-seed-qa, que provisiona contas QA de verdade.'
    USING ERRCODE = 'feature_not_supported',
          HINT = 'supabase.functions.invoke("sicoob-seed-qa", { body: { scenario: "default" } })';
END;
$$;

REVOKE ALL ON FUNCTION public.seed_qa_scenario(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.provision_qa_accounts() FROM PUBLIC, anon, authenticated;

COMMENT ON FUNCTION public.seed_qa_scenario(TEXT) IS
  'DB-33: desativada (devolvia success fixo). Use a Edge sicoob-seed-qa.';
COMMENT ON FUNCTION public.provision_qa_accounts() IS
  'DB-33: desativada (devolvia ready fixo). Use a Edge sicoob-seed-qa.';
