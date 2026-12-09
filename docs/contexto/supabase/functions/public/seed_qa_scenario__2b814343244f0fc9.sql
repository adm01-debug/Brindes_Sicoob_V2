CREATE OR REPLACE FUNCTION public.seed_qa_scenario(scenario_name text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RAISE EXCEPTION
    'seed_qa_scenario foi desativada (DB-33): use a Edge Function sicoob-seed-qa, que grava de verdade.'
    USING ERRCODE = 'feature_not_supported',
          HINT = 'supabase.functions.invoke("sicoob-seed-qa", { body: { scenario } })';
END;
$function$
