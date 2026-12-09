CREATE OR REPLACE FUNCTION public.provision_qa_accounts()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RAISE EXCEPTION
    'provision_qa_accounts foi desativada (DB-33): use a Edge Function sicoob-seed-qa, que provisiona contas QA de verdade.'
    USING ERRCODE = 'feature_not_supported',
          HINT = 'supabase.functions.invoke("sicoob-seed-qa", { body: { scenario: "default" } })';
END;
$function$
