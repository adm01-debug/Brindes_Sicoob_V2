-- PLC-42 / PLA-D01 / PLA-T079 / ADM-24 / FE-084 / DOC-16 / DOC-48 / EDG-12 / EDG-13 / PLC-45
-- Substitui o Bitrix24 pelo CRM nativo do ecossistema (decisao do dono, 21/12/2026).
--
-- Medido em producao (cfmzkthhgliqelozlmwu, somente leitura, 21/12/2026):
--   * bitrix_clients = 0, bitrix_deals = 0, bitrix_sync_logs = 0  -> nenhum dado a perder;
--   * quotes = 0, quote_items = 0, quote_history = 0             -> nenhum orcamento legado;
--   * seller_bitrix_map = 7 vinculos ativos (email -> ID do responsavel no Bitrix).
--
-- O que esta migration faz, na ordem:
--   1. Renomeia seller_bitrix_map -> seller_crm_map e bitrix_seller_id ->
--      legacy_bitrix_seller_id (os 7 vinculos sao preservados byte a byte), adiciona
--      user_id (resolvido por e-mail em auth.users via trigger) e recria as policies
--      com nome neutro (mesma regra: can_manage_connections + updated_by = auth.uid()).
--   2. Cria public.crm_deals: o "negocio" do CRM nativo, ligado ao orcamento
--      (quote_id), com valor, moeda, estagio, empresa, vendedor, cor, itens e frete.
--      RLS: vendedor le o proprio negocio; escrita direta so por can_manage_connections.
--   3. Cria public.sync_quote_to_crm(p_quote_id uuid): RPC SECURITY DEFINER que
--      cria ou atualiza o negocio do orcamento (idempotente por quote_id), grava a
--      trilha em quote_history (action crm_sync_success, channel crm_nativo) e
--      devolve { deal_id, created }. Sem chamada externa, sem n8n, sem Bitrix.
--   4. Desliga e remove TODOS os objetos Bitrix24 do banco: crons
--      sicoob-bitrix-sync-full / sicoob-quote-bitrix-retry, funcoes
--      dispatch_bitrix_sync_full, dispatch_quote_bitrix_retry,
--      record_quote_bitrix_sync, record_quote_bitrix_sync_failure,
--      list_quotes_due_for_bitrix_retry, indice idx_quotes_bitrix_sync_retry,
--      tabelas espelho bitrix_sync_logs / bitrix_deals / bitrix_clients.
--      Antes de qualquer DROP, confere que as tabelas espelho estao vazias.
--
-- NAO remove nesta migration (etapa 2, fora do escopo seguro):
--   * colunas legadas de public.quotes (bitrix_*, synced_to_bitrix, synced_at) --
--     o guard_quote_governance_write le essas colunas; ficam inertes, sem leitor
--     nem escritor no codigo novo. Remocao exige reescrever o guard (propria PR).
--
-- Down (reversao): ver bloco no fim do arquivo.

-- ── 1. seller_bitrix_map -> seller_crm_map ─────────────────────────────────
ALTER TABLE public.seller_bitrix_map RENAME TO seller_crm_map;

ALTER TABLE public.seller_crm_map RENAME COLUMN bitrix_seller_id TO legacy_bitrix_seller_id;
ALTER TABLE public.seller_crm_map ALTER COLUMN legacy_bitrix_seller_id DROP NOT NULL;
COMMENT ON COLUMN public.seller_crm_map.legacy_bitrix_seller_id IS
  'Legado Bitrix24 (somente historico; nao usado pelo CRM nativo). O responsavel e resolvido por e-mail / user_id.';

ALTER TABLE public.seller_crm_map
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;

COMMENT ON COLUMN public.seller_crm_map.user_id IS
  'Usuario de auth.users resolvido pelo e-mail do vendedor (trigger seller_crm_map_fill_user_id).';

UPDATE public.seller_crm_map m
SET user_id = u.id
FROM auth.users u
WHERE lower(u.email) = lower(m.email)
  AND m.user_id IS NULL;

CREATE OR REPLACE FUNCTION public.seller_crm_map_fill_user_id()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
BEGIN
  IF NEW.user_id IS NULL THEN
    SELECT u.id INTO NEW.user_id
    FROM auth.users u
    WHERE lower(u.email) = lower(NEW.email)
    LIMIT 1;
  END IF;
  RETURN NEW;
END
$function$;

REVOKE ALL ON FUNCTION public.seller_crm_map_fill_user_id() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_seller_crm_map_fill_user_id ON public.seller_crm_map;
CREATE TRIGGER trg_seller_crm_map_fill_user_id
  BEFORE INSERT ON public.seller_crm_map
  FOR EACH ROW EXECUTE FUNCTION public.seller_crm_map_fill_user_id();

REVOKE ALL ON TABLE public.seller_crm_map FROM PUBLIC;
REVOKE ALL ON TABLE public.seller_crm_map FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.seller_crm_map TO authenticated;
GRANT ALL ON TABLE public.seller_crm_map TO service_role;

DROP POLICY IF EXISTS "seller_bitrix_map_select_conexoes" ON public.seller_crm_map;
DROP POLICY IF EXISTS "seller_bitrix_map_insert_conexoes" ON public.seller_crm_map;
DROP POLICY IF EXISTS "seller_bitrix_map_update_conexoes" ON public.seller_crm_map;
DROP POLICY IF EXISTS "seller_bitrix_map_delete_conexoes" ON public.seller_crm_map;

CREATE POLICY "seller_crm_map_select_conexoes"
  ON public.seller_crm_map FOR SELECT TO authenticated
  USING (public.can_manage_connections((SELECT auth.uid())));

CREATE POLICY "seller_crm_map_insert_conexoes"
  ON public.seller_crm_map FOR INSERT TO authenticated
  WITH CHECK (
    public.can_manage_connections((SELECT auth.uid()))
    AND updated_by IS NOT DISTINCT FROM (SELECT auth.uid())
  );

CREATE POLICY "seller_crm_map_update_conexoes"
  ON public.seller_crm_map FOR UPDATE TO authenticated
  USING (public.can_manage_connections((SELECT auth.uid())))
  WITH CHECK (
    public.can_manage_connections((SELECT auth.uid()))
    AND updated_by IS NOT DISTINCT FROM (SELECT auth.uid())
  );

CREATE POLICY "seller_crm_map_delete_conexoes"
  ON public.seller_crm_map FOR DELETE TO authenticated
  USING (public.can_manage_connections((SELECT auth.uid())));

COMMENT ON TABLE public.seller_crm_map IS
  'CRM nativo (substitui seller_bitrix_map): vinculo e-mail do vendedor -> cor (hex) e usuario, usado por sync_quote_to_crm. Leitura/escrita por can_manage_connections() em /admin/conexoes.';

-- ── 2. crm_deals: negocio do CRM nativo ────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.crm_deals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id uuid UNIQUE REFERENCES public.quotes(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 200),
  company_id text CHECK (company_id IS NULL OR length(btrim(company_id)) BETWEEN 1 AND 120),
  company_name text,
  value numeric NOT NULL DEFAULT 0 CHECK (value >= 0),
  currency text NOT NULL DEFAULT 'BRL' CHECK (currency ~ '^[A-Z]{3}$'),
  stage text NOT NULL DEFAULT 'novo'
    CHECK (stage IN ('novo', 'em_negociacao', 'proposta_enviada', 'ganho', 'perdido')),
  close_date date,
  comments text,
  seller_email text CHECK (seller_email IS NULL OR seller_email = lower(btrim(seller_email))),
  seller_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  seller_color text CHECK (seller_color IS NULL OR seller_color ~ '^#[0-9A-Fa-f]{6}$'),
  products jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(products) = 'array'),
  freight jsonb CHECK (freight IS NULL OR jsonb_typeof(freight) = 'object'),
  discount_percent numeric CHECK (discount_percent IS NULL OR (discount_percent >= 0 AND discount_percent <= 100)),
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.crm_deals IS
  'CRM nativo (substitui os negocios do Bitrix24): um negocio por orcamento (quote_id unico), criado/atualizado por sync_quote_to_crm ou pelo painel /admin/conexoes (aba CRM).';

CREATE INDEX IF NOT EXISTS idx_crm_deals_seller_user
  ON public.crm_deals (seller_user_id) WHERE seller_user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_crm_deals_created_at
  ON public.crm_deals (created_at DESC);

CREATE OR REPLACE FUNCTION public.set_crm_deals_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $function$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END
$function$;

REVOKE ALL ON FUNCTION public.set_crm_deals_updated_at() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_crm_deals_updated_at ON public.crm_deals;
CREATE TRIGGER trg_crm_deals_updated_at
  BEFORE UPDATE ON public.crm_deals
  FOR EACH ROW EXECUTE FUNCTION public.set_crm_deals_updated_at();

ALTER TABLE public.crm_deals ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.crm_deals FROM PUBLIC;
REVOKE ALL ON TABLE public.crm_deals FROM anon;
REVOKE ALL ON TABLE public.crm_deals FROM authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.crm_deals TO authenticated;
GRANT ALL ON TABLE public.crm_deals TO service_role;

DROP POLICY IF EXISTS "crm_deals_select_escopo" ON public.crm_deals;
CREATE POLICY "crm_deals_select_escopo"
  ON public.crm_deals FOR SELECT TO authenticated
  USING (
    public.can_manage_connections((SELECT auth.uid()))
    OR seller_user_id = (SELECT auth.uid())
    OR created_by = (SELECT auth.uid())
  );

DROP POLICY IF EXISTS "crm_deals_insert_conexoes" ON public.crm_deals;
CREATE POLICY "crm_deals_insert_conexoes"
  ON public.crm_deals FOR INSERT TO authenticated
  WITH CHECK (
    public.can_manage_connections((SELECT auth.uid()))
    AND created_by = (SELECT auth.uid())
  );

DROP POLICY IF EXISTS "crm_deals_update_conexoes" ON public.crm_deals;
CREATE POLICY "crm_deals_update_conexoes"
  ON public.crm_deals FOR UPDATE TO authenticated
  USING (public.can_manage_connections((SELECT auth.uid())))
  WITH CHECK (public.can_manage_connections((SELECT auth.uid())));

DROP POLICY IF EXISTS "crm_deals_delete_conexoes" ON public.crm_deals;
CREATE POLICY "crm_deals_delete_conexoes"
  ON public.crm_deals FOR DELETE TO authenticated
  USING (public.can_manage_connections((SELECT auth.uid())));

-- ── 3. sync_quote_to_crm: orcamento -> negocio do CRM nativo ───────────────
CREATE OR REPLACE FUNCTION public.sync_quote_to_crm(p_quote_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_quote public.quotes%ROWTYPE;
  v_existing public.crm_deals%ROWTYPE;
  v_deal public.crm_deals%ROWTYPE;
  v_products jsonb;
  v_freight jsonb;
  v_seller_email text;
  v_seller_color text;
  v_title text;
  v_created boolean := false;
  v_deal_id uuid;
  v_inserted boolean;
  v_snapshot jsonb;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Faca login para sincronizar o orcamento com o CRM.';
  END IF;

  SELECT * INTO v_quote
  FROM public.quotes q
  WHERE q.id = p_quote_id
    AND q.deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Orcamento nao encontrado.';
  END IF;

  IF v_quote.seller_id IS DISTINCT FROM v_actor
     AND NOT public.can_manage_connections(v_actor) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Voce nao tem permissao para sincronizar este orcamento com o CRM.';
  END IF;

  IF v_quote.status::text NOT IN ('sent', 'viewed', 'approved', 'approved_singular') THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Sincronize apenas orcamentos enviados ou aprovados.';
  END IF;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', i.id,
      'product_name', i.product_name,
      'product_sku', i.product_sku,
      'quantity', i.quantity,
      'unit_price', i.unit_price,
      'color_name', i.color_name,
      'personalizations', COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'technique_name', p.technique_name,
          'total_cost', p.total_cost,
          'setup_cost', p.setup_cost,
          'width_cm', p.width_cm,
          'height_cm', p.height_cm,
          'area_cm2', p.area_cm2,
          'notes', p.notes
        ) ORDER BY p.created_at)
        FROM public.quote_item_personalizations p
        WHERE p.quote_item_id = i.id
      ), '[]'::jsonb)
    ) ORDER BY i.sort_order NULLS LAST, i.created_at
  ), '[]'::jsonb)
  INTO v_products
  FROM public.quote_items i
  WHERE i.quote_id = p_quote_id;

  v_freight := CASE
    WHEN v_quote.shipping_type IS NULL AND v_quote.shipping_cost IS NULL THEN NULL
    ELSE jsonb_build_object('type', v_quote.shipping_type, 'value', COALESCE(v_quote.shipping_cost, 0))
  END;

  SELECT u.email INTO v_seller_email
  FROM auth.users u
  WHERE u.id = v_quote.seller_id;

  SELECT m.color_hex INTO v_seller_color
  FROM public.seller_crm_map m
  WHERE m.email = lower(COALESCE(v_seller_email, ''))
    AND m.ativo;

  v_title := 'Orcamento '
    || COALESCE(NULLIF(btrim(v_quote.quote_number), ''), p_quote_id::text)
    || COALESCE(' - ' || NULLIF(btrim(v_quote.client_name), ''), '');

  -- `quote_id` e unico em crm_deals: a mesma instrucao cria o negocio e, nas
  -- chamadas seguintes, atualiza. Upsert com ON CONFLICT evita o SELECT ... FOR
  -- UPDATE sobre linha inexistente (que nao trava nada) e a corrida em que dois
  -- cliques simultaneos disputam a unique.
  SELECT * INTO v_existing
  FROM public.crm_deals d
  WHERE d.quote_id = p_quote_id;

  v_snapshot := jsonb_build_object(
    'title', v_title,
    'company_name', COALESCE(NULLIF(btrim(v_quote.client_company), ''), v_existing.company_name),
    'value', GREATEST(COALESCE(v_quote.total, 0), 0),
    'seller_email', COALESCE(lower(NULLIF(btrim(v_seller_email), '')), v_existing.seller_email),
    'seller_user_id', COALESCE(v_quote.seller_id, v_existing.seller_user_id),
    'seller_color', COALESCE(v_seller_color, v_existing.seller_color),
    'products', v_products,
    'freight', v_freight
  );

  INSERT INTO public.crm_deals AS d (
    quote_id, title, company_name, value, seller_email, seller_user_id,
    seller_color, products, freight, discount_percent, created_by
  ) VALUES (
    p_quote_id,
    v_title,
    NULLIF(btrim(v_quote.client_company), ''),
    GREATEST(COALESCE(v_quote.total, 0), 0),
    lower(NULLIF(btrim(v_seller_email), '')),
    v_quote.seller_id,
    v_seller_color,
    v_products,
    v_freight,
    v_quote.discount_percent,
    v_actor
  )
  ON CONFLICT (quote_id) DO UPDATE SET
    title = EXCLUDED.title,
    company_name = COALESCE(EXCLUDED.company_name, d.company_name),
    value = EXCLUDED.value,
    seller_email = COALESCE(EXCLUDED.seller_email, d.seller_email),
    seller_user_id = COALESCE(EXCLUDED.seller_user_id, d.seller_user_id),
    seller_color = COALESCE(EXCLUDED.seller_color, d.seller_color),
    products = EXCLUDED.products,
    freight = EXCLUDED.freight,
    discount_percent = EXCLUDED.discount_percent
  RETURNING d.id, (xmax = 0) INTO v_deal_id, v_inserted;

  SELECT * INTO v_deal FROM public.crm_deals d WHERE d.id = v_deal_id;
  v_created := COALESCE(v_inserted, false);

  -- Sem mudanca real nao entra linha na trilha: o botao pode ser reenviado
  -- quantas vezes o vendedor quiser sem encher o historico do orcamento.
  IF v_created
     OR v_deal.title IS DISTINCT FROM v_snapshot ->> 'title'
     OR v_deal.company_name IS DISTINCT FROM v_snapshot ->> 'company_name'
     OR v_deal.value IS DISTINCT FROM (v_snapshot ->> 'value')::numeric
     OR v_deal.seller_email IS DISTINCT FROM v_snapshot ->> 'seller_email'
     OR v_deal.seller_user_id IS DISTINCT FROM (v_snapshot ->> 'seller_user_id')::uuid
     OR v_deal.seller_color IS DISTINCT FROM v_snapshot ->> 'seller_color'
     OR v_deal.products IS DISTINCT FROM v_snapshot -> 'products'
     OR v_deal.freight IS DISTINCT FROM v_snapshot -> 'freight'
  THEN
    INSERT INTO public.quote_history (quote_id, user_id, action, description, metadata)
    VALUES (
      p_quote_id,
      v_actor,
      'crm_sync_success',
      CASE WHEN v_created THEN 'Orcamento sincronizado com o CRM' ELSE 'Orcamento atualizado no CRM' END,
      jsonb_build_object(
        'channel', 'crm_nativo',
        'deal_id', v_deal.id,
        'products_count', jsonb_array_length(v_products)
      )
    );
  END IF;

  RETURN jsonb_build_object('deal_id', v_deal.id, 'created', v_created);
END
$function$;

REVOKE ALL ON FUNCTION public.sync_quote_to_crm(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sync_quote_to_crm(uuid) TO authenticated, service_role;

COMMENT ON FUNCTION public.sync_quote_to_crm(uuid) IS
  'CRM nativo (substitui sync-quote-bitrix): cria/atualiza o negocio do orcamento em crm_deals (idempotente por quote_id), registra a trilha em quote_history e devolve {deal_id, created}. Exige vendedor dono ou can_manage_connections; status enviado/visto/aprovado.';

-- ── 4. Desligamento definitivo do Bitrix24 no banco ────────────────────────
DO $desagenda$
DECLARE
  v_job record;
BEGIN
  FOR v_job IN
    SELECT jobid FROM cron.job
    WHERE jobname IN ('sicoob-bitrix-sync-full', 'sicoob-quote-bitrix-retry')
  LOOP
    PERFORM cron.unschedule(v_job.jobid);
  END LOOP;
END $desagenda$;

DROP INDEX IF EXISTS public.idx_quotes_bitrix_sync_retry;

DROP FUNCTION IF EXISTS public.dispatch_bitrix_sync_full() CASCADE;
DROP FUNCTION IF EXISTS public.dispatch_quote_bitrix_retry() CASCADE;
DROP FUNCTION IF EXISTS public.record_quote_bitrix_sync(uuid, text, text) CASCADE;
DROP FUNCTION IF EXISTS public.record_quote_bitrix_sync_failure(uuid, text) CASCADE;
DROP FUNCTION IF EXISTS public.list_quotes_due_for_bitrix_retry(integer) CASCADE;
DROP FUNCTION IF EXISTS public.update_bitrix_clients_updated_at() CASCADE;

DO $conferencia_espelhos$
DECLARE
  v_count bigint;
BEGIN
  SELECT count(*) INTO v_count FROM public.bitrix_clients;
  IF v_count > 0 THEN
    RAISE EXCEPTION 'bitrix_clients ainda tem % linha(s); migre antes de remover', v_count;
  END IF;
  SELECT count(*) INTO v_count FROM public.bitrix_deals;
  IF v_count > 0 THEN
    RAISE EXCEPTION 'bitrix_deals ainda tem % linha(s); migre antes de remover', v_count;
  END IF;
  SELECT count(*) INTO v_count FROM public.bitrix_sync_logs;
  IF v_count > 0 THEN
    RAISE EXCEPTION 'bitrix_sync_logs ainda tem % linha(s); migre antes de remover', v_count;
  END IF;
END $conferencia_espelhos$;

-- Backup exigido por CONTRIBUTING.md antes de DROP: mesmo com as tabelas vazias
-- (conferencia acima), guarda o estado exato no momento anterior ao desligamento.
DO $backup_bitrix$
BEGIN
  IF to_regclass('public.bitrix_clients') IS NOT NULL THEN
    CREATE TABLE IF NOT EXISTS public._backup_bitrix_clients_20261221 AS
      SELECT * FROM public.bitrix_clients;
  END IF;
  IF to_regclass('public.bitrix_deals') IS NOT NULL THEN
    CREATE TABLE IF NOT EXISTS public._backup_bitrix_deals_20261221 AS
      SELECT * FROM public.bitrix_deals;
  END IF;
  IF to_regclass('public.bitrix_sync_logs') IS NOT NULL THEN
    CREATE TABLE IF NOT EXISTS public._backup_bitrix_sync_logs_20261221 AS
      SELECT * FROM public.bitrix_sync_logs;
  END IF;
END $backup_bitrix$;

DO $rls_backup_bitrix$
DECLARE
  v_table text;
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'public._backup_bitrix_clients_20261221',
    'public._backup_bitrix_deals_20261221',
    'public._backup_bitrix_sync_logs_20261221'
  ] LOOP
    IF to_regclass(v_table) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', v_table);
      EXECUTE format('REVOKE ALL ON TABLE %s FROM PUBLIC, anon, authenticated, service_role', v_table);
    END IF;
  END LOOP;
END $rls_backup_bitrix$;

-- Conexoes do tipo bitrix24 cadastradas em /admin/conexoes param de ser testadas
-- pelo cron connections-auto-test (o tipo nao e mais suportado pelo runner).
DO $desliga_conexoes_bitrix$
BEGIN
  IF to_regclass('public.external_connections') IS NOT NULL THEN
    UPDATE public.external_connections
       SET auto_test_enabled = false
     WHERE type = 'bitrix24'
       AND auto_test_enabled;
  END IF;
END $desliga_conexoes_bitrix$;

DROP TABLE IF EXISTS public.bitrix_sync_logs CASCADE;
DROP TABLE IF EXISTS public.bitrix_deals CASCADE;
DROP TABLE IF EXISTS public.bitrix_clients CASCADE;

-- ── Assertions (falham a migration se o contrato quebrar) ──────────────────
DO $assert$
DECLARE
  v_definer boolean;
  v_config text[];
BEGIN
  IF to_regclass('public.seller_bitrix_map') IS NOT NULL THEN
    RAISE EXCEPTION 'seller_bitrix_map deveria ter sido renomeada para seller_crm_map';
  END IF;
  IF to_regclass('public.seller_crm_map') IS NULL THEN
    RAISE EXCEPTION 'seller_crm_map ausente';
  END IF;
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.seller_crm_map'::regclass) THEN
    RAISE EXCEPTION 'RLS desligada em seller_crm_map';
  END IF;
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.crm_deals'::regclass) THEN
    RAISE EXCEPTION 'RLS desligada em crm_deals';
  END IF;
  IF has_table_privilege('anon', 'public.crm_deals', 'SELECT') THEN
    RAISE EXCEPTION 'crm_deals legivel por anon';
  END IF;
  IF has_table_privilege('anon', 'public.seller_crm_map', 'SELECT') THEN
    RAISE EXCEPTION 'seller_crm_map legivel por anon';
  END IF;
  IF NOT has_function_privilege('authenticated', 'public.sync_quote_to_crm(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated sem EXECUTE em sync_quote_to_crm';
  END IF;
  IF has_function_privilege('anon', 'public.sync_quote_to_crm(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon com EXECUTE em sync_quote_to_crm';
  END IF;

  SELECT p.prosecdef, p.proconfig INTO v_definer, v_config
  FROM pg_proc p
  WHERE p.oid = 'public.sync_quote_to_crm(uuid)'::regprocedure;
  IF NOT v_definer THEN
    RAISE EXCEPTION 'sync_quote_to_crm deve ser SECURITY DEFINER';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM unnest(COALESCE(v_config, ARRAY[]::text[])) AS c
    WHERE c LIKE 'search_path=%'
  ) THEN
    RAISE EXCEPTION 'sync_quote_to_crm deve fixar search_path';
  END IF;

  IF to_regclass('public.bitrix_clients') IS NOT NULL
     OR to_regclass('public.bitrix_deals') IS NOT NULL
     OR to_regclass('public.bitrix_sync_logs') IS NOT NULL THEN
    RAISE EXCEPTION 'tabelas espelho do Bitrix24 ainda existem';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname IN (
    'dispatch_bitrix_sync_full', 'dispatch_quote_bitrix_retry',
    'record_quote_bitrix_sync', 'record_quote_bitrix_sync_failure',
    'list_quotes_due_for_bitrix_retry')) THEN
    RAISE EXCEPTION 'funcoes do Bitrix24 ainda existem';
  END IF;
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname IN ('sicoob-bitrix-sync-full', 'sicoob-quote-bitrix-retry')) THEN
    RAISE EXCEPTION 'crons do Bitrix24 ainda agendados';
  END IF;
END $assert$;

-- =====================================================
-- Down (reversao) — executar somente se precisar voltar atras
-- =====================================================
--   CREATE TABLE public.bitrix_clients (...)  -- ver 20260922160000
--   CREATE TABLE public.bitrix_deals (...)
--   CREATE TABLE public.bitrix_sync_logs (...)
--   DROP FUNCTION IF EXISTS public.sync_quote_to_crm(uuid);
--   DROP TABLE IF EXISTS public.crm_deals;
--   DROP TRIGGER IF EXISTS trg_seller_crm_map_fill_user_id ON public.seller_crm_map;
--   DROP FUNCTION IF EXISTS public.seller_crm_map_fill_user_id();
--   ALTER TABLE public.seller_crm_map DROP COLUMN IF EXISTS user_id;
--   ALTER TABLE public.seller_crm_map RENAME COLUMN legacy_bitrix_seller_id TO bitrix_seller_id;
--   ALTER TABLE public.seller_crm_map ALTER COLUMN bitrix_seller_id SET NOT NULL;
--   ALTER TABLE public.seller_crm_map RENAME TO seller_bitrix_map;
--   (recriar policies seller_bitrix_map_*, crons e funcoes conforme migrations 20261207240000, 20261209180000, 20261212010000 e 20261212020000)
