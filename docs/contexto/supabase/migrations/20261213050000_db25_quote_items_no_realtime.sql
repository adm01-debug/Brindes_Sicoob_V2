-- DB-25: `quote_items` consumida por `postgres_changes` mas fora da publicação.
--
-- Medido em 13/12/2026 no projeto cfmzkthhgliqelozlmwu:
--   pg_publication_tables → custom_kits, device_login_notifications,
--   discount_approval_requests, kit_comments, login_attempts, notifications,
--   orders, product_views, quotes, search_analytics, sicoob_orders.
--   `quote_items` NÃO está na lista.
-- E `useRealtimeSync('quote_items', ...)` é chamado em
-- src/pages/GestorOrcamentos.tsx:49 — a tela de consolidação nunca recebe
-- evento nenhum, então o total do orçamento só muda com F5.
--
-- A tabela já cumpre os pré-requisitos do padrão de
-- 20261118130100_enable_scoped_business_realtime.sql: RLS ativa
-- (`relrowsecurity = true`) e `quote_items_select_scope` para `authenticated`.
-- A publicação continua seletiva (puballtables = false).

DO $realtime$
DECLARE
  target_table text;
  target_tables constant text[] := ARRAY['quote_items'];
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_publication
    WHERE pubname = 'supabase_realtime'
      AND NOT puballtables
  ) THEN
    RAISE EXCEPTION 'A publicação seletiva supabase_realtime não está disponível.';
  END IF;

  FOREACH target_table IN ARRAY target_tables LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_catalog.pg_class c
      JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public'
        AND c.relname = target_table
        AND c.relkind IN ('r', 'p')
        AND c.relrowsecurity
    ) THEN
      RAISE EXCEPTION 'Realtime recusado para public.%: tabela ausente ou sem RLS.', target_table;
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM pg_catalog.pg_policy p
      JOIN pg_catalog.pg_class c ON c.oid = p.polrelid
      JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public'
        AND c.relname = target_table
        AND p.polcmd IN ('r', '*')
        AND p.polroles && ARRAY[
          'authenticated'::regrole::oid,
          0::oid
        ]
    ) THEN
      RAISE EXCEPTION 'Realtime recusado para public.%: política SELECT ausente.', target_table;
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM pg_catalog.pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = target_table
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', target_table);
      RAISE NOTICE 'Realtime habilitado para public.%', target_table;
    ELSE
      RAISE NOTICE 'Realtime já habilitado para public.%', target_table;
    END IF;
  END LOOP;
END
$realtime$;

COMMENT ON TABLE public.quote_items IS
  'Itens do orçamento. Publicada em supabase_realtime (DB-25) porque GestorOrcamentos assina postgres_changes nesta tabela; RLS quote_items_select_scope limita o que cada sessão recebe.';
