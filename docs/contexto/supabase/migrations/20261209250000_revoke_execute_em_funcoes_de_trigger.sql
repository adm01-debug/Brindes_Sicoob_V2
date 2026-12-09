-- Funções de trigger SECURITY DEFINER criadas em migrations recentes herdaram,
-- na criação, o EXECUTE default que o Postgres dá a anon/authenticated em public.
-- O `REVOKE ALL ... FROM PUBLIC` de migrations antigas não remove esses grants
-- explícitos: a função continuou chamável por /rest/v1/rpc/<nome> com privilégio
-- do owner (lints 0028/0029, gate `check-security-definer-acl`).
--
-- Função de trigger não exige EXECUTE do invocador — o Postgres dispara o trigger
-- sem checar privilégio — então revogar não desliga nenhuma regra de negócio.

REVOKE ALL ON FUNCTION public.assert_aal2_for_privileged_write() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.assert_aal2_for_privileged_write() TO service_role;

REVOKE ALL ON FUNCTION public.assert_pa_budget_value_authority() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.assert_pa_budget_value_authority() TO service_role;

REVOKE ALL ON FUNCTION public.tg_quote_respects_pa_alcada() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tg_quote_respects_pa_alcada() TO service_role;

-- Retenção de alertas roda por cron como postgres; anon não tem motivo para chamar.
REVOKE ALL ON FUNCTION public.cleanup_workspace_notification_alerts(integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cleanup_workspace_notification_alerts(integer, integer) TO service_role;

DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT p.proname, pg_get_function_identity_arguments(p.oid) AS args
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.prosecdef
       AND p.proname IN (
         'assert_aal2_for_privileged_write',
         'assert_pa_budget_value_authority',
         'tg_quote_respects_pa_alcada'
       )
       AND (
         has_function_privilege('anon', p.oid, 'EXECUTE')
         OR has_function_privilege('authenticated', p.oid, 'EXECUTE')
       )
  LOOP
    RAISE EXCEPTION 'funcao de trigger %(%) ainda executavel por anon/authenticated', r.proname, r.args;
  END LOOP;

  IF has_function_privilege('anon', 'public.cleanup_workspace_notification_alerts(integer, integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'cleanup_workspace_notification_alerts ainda executavel por anon';
  END IF;
END
$$;
