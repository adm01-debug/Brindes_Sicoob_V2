-- Fecha o `search_path` mutável das 4 últimas funções SECURITY DEFINER de
-- notificação e tira do papel `authenticated` o que não tem consumidor.
--
-- Medido em produção (`cfmzkthhgliqelozlmwu`) em 01/12/2026 por `pg_proc`:
-- de 243 tabelas em `public` nenhuma está sem RLS e nenhuma tem RLS sem policy,
-- mas **4 funções SECURITY DEFINER não fixam `search_path`**:
--
--   public.get_unread_count()
--   public.is_dnd_active(uuid)
--   public.mark_all_notifications_read()
--   public.mark_notification_read(uuid)
--
-- As quatro são VOLATILE, têm EXECUTE para `authenticated` e usam nomes **sem
-- qualificação** no corpo (`notifications`, `notification_preferences`). É o
-- advisory "Function Search Path Mutable": com o `search_path` aberto, o nome
-- `notifications` pode resolver para outro objeto antes de `public`, e a função
-- roda com o privilégio do dono. Todas as outras SECURITY DEFINER do
-- repositório já fixam `search_path`; estas ficaram de fora.
--
-- Consumo medido: `rpc('get_unread_count')`, `rpc('mark_all_notifications_read')`,
-- `rpc('mark_notification_read')` e `rpc('is_dnd_active')` não aparecem em `src/`
-- nem em `supabase/functions`. O sino do portal lê `workspace_notifications`
-- direto; estas quatro operam na tabela legada `notifications`.
--
-- `is_dnd_active(uuid)` está, além disso, **quebrada**: o corpo lê
-- `v_prefs.dnd_days`, `v_prefs.dnd_start_time` e `v_prefs.dnd_end_time`, e
-- `notification_preferences` em produção só tem uma dessas quatro colunas (as
-- reais são `dnd_start`/`dnd_end`, como em `dispatch-notification-queue`). Com
-- `dnd_enabled = true` ela levanta erro de campo inexistente. Aqui ela só é
-- fechada; **remover** função é destrutivo e fica para decisão do dono.
--
-- Esta migration não cria, não apaga e não altera corpo de função: só fixa
-- `search_path` e estreita a ACL. Reversão documentada no fim.

DO $sicoob_sp$
DECLARE
  v_fn text;
BEGIN
  FOREACH v_fn IN ARRAY ARRAY[
    'public.get_unread_count()',
    'public.is_dnd_active(uuid)',
    'public.mark_all_notifications_read()',
    'public.mark_notification_read(uuid)'
  ] LOOP
    IF to_regprocedure(v_fn) IS NOT NULL THEN
      EXECUTE format('ALTER FUNCTION %s SET search_path = pg_catalog, public', v_fn);
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', v_fn);
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM anon', v_fn);
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM authenticated', v_fn);
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', v_fn);
    END IF;
  END LOOP;
END $sicoob_sp$;

-- Assercao: o lote roda numa única transação, então qualquer resíduo aborta a
-- aplicação em vez de deixar o gate passar por engano.
DO $sicoob_sp_assert$
DECLARE
  v_sobrou text;
BEGIN
  SELECT string_agg(p.oid::regprocedure::text, ', ' ORDER BY p.oid::regprocedure::text)
    INTO v_sobrou
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.prosecdef
    AND NOT EXISTS (
      SELECT 1 FROM unnest(COALESCE(p.proconfig, '{}'::text[])) cfg
       WHERE cfg LIKE 'search_path=%'
    );

  IF v_sobrou IS NOT NULL THEN
    RAISE EXCEPTION 'SECURITY DEFINER sem search_path fixo em public: %', v_sobrou;
  END IF;

  -- Por assinatura exata, nunca por nome: `is_dnd_active()` (sem argumento) é a
  -- RPC revisada que o frontend chama com `auth.uid()` e DEVE continuar
  -- executável por `authenticated` (20260427114657 PASSO 3, reafirmado em
  -- 20261125193000). Casar por `proname` apanharia ela por engano.
  SELECT string_agg(assinatura, ', ' ORDER BY assinatura)
    INTO v_sobrou
  FROM unnest(ARRAY[
    'public.get_unread_count()',
    'public.is_dnd_active(uuid)',
    'public.mark_all_notifications_read()',
    'public.mark_notification_read(uuid)'
  ]) AS alvo(assinatura)
  WHERE to_regprocedure(alvo.assinatura) IS NOT NULL
    AND (
      has_function_privilege('anon', to_regprocedure(alvo.assinatura), 'EXECUTE')
      OR has_function_privilege('authenticated', to_regprocedure(alvo.assinatura), 'EXECUTE')
    );

  IF v_sobrou IS NOT NULL THEN
    RAISE EXCEPTION 'helper de notificacao legado ainda executavel por anon/authenticated: %', v_sobrou;
  END IF;
END $sicoob_sp_assert$;

-- =====================================================
-- Down (reversão)
-- =====================================================
-- A ACL e o search_path anteriores, medidos em produção antes desta migration:
-- as quatro sem `proconfig` e com EXECUTE para `authenticated`. Para reverter:
--
--   ALTER FUNCTION public.get_unread_count()                RESET search_path;
--   ALTER FUNCTION public.is_dnd_active(uuid)               RESET search_path;
--   ALTER FUNCTION public.mark_all_notifications_read()     RESET search_path;
--   ALTER FUNCTION public.mark_notification_read(uuid)      RESET search_path;
--   GRANT EXECUTE ON FUNCTION public.get_unread_count()            TO authenticated;
--   GRANT EXECUTE ON FUNCTION public.is_dnd_active(uuid)           TO authenticated;
--   GRANT EXECUTE ON FUNCTION public.mark_all_notifications_read() TO authenticated;
--   GRANT EXECUTE ON FUNCTION public.mark_notification_read(uuid)  TO authenticated;
