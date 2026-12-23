-- PLC-66: o CRM nativo herda o teto de reenvio do antigo sync-quote-bitrix.
--
-- Contexto: a edge `sync-quote-bitrix` (EDG-12) aplicava CRM_SYNC_RATE_LIMIT =
-- 5 requisicoes por 60s por orcamento (supabase/functions/sync-quote-bitrix/
-- sync-rules.ts). O PLC-42 trocou a integracao pela RPC `sync_quote_to_crm`, mas
-- trouxe apenas a elegibilidade por status: o teto nao veio. Hoje o botao
-- "Sincronizar com CRM" so tem guarda de `isPending` no React
-- (src/hooks/quotes/useQuoteCrmSync.ts) e o cliente tenta de novo pela fila local
-- com backoff (src/lib/crmSyncQueue.ts). Aba recarregada, clique em duas abas ou
-- chamada direta da RPC nao passam por nenhuma dessas guardas: cada chamada faz
-- upsert em crm_deals e grava trilha em quote_history.
--
-- Regra: no maximo 5 chamadas efetivadas por orcamento numa janela de 60
-- segundos, contadas em quote_history (action = 'sync_success',
-- metadata.channel = 'crm_nativo'). A trilha e o melhor relogio disponivel:
-- ja e escrita pela RPC em toda chamada que mexeu no negocio, entao tentativa
-- barrada nao entra na contagem.
--
-- Corpo identico ao da PLC-42 mais o bloco de teto; CREATE OR REPLACE mantem
-- os grants existentes (authenticated, service_role).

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
  v_rowcount integer;
  v_recent integer;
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

  -- PLC-66: teto herdado do sync-quote-bitrix (CRM_SYNC_RATE_LIMIT = 5 / 60s).
  -- Conta as sincronizacoes efetivadas nos ultimos 60 segundos pela trilha.
  SELECT count(*) INTO v_recent
  FROM public.quote_history h
  WHERE h.quote_id = p_quote_id
    AND h.action = 'sync_success'
    AND h.metadata ->> 'channel' = 'crm_nativo'
    AND h.created_at > now() - interval '60 seconds';

  IF v_recent >= 5 THEN
    RAISE EXCEPTION USING
      ERRCODE = 'P0001',
      MESSAGE = 'Este orcamento ja foi sincronizado 5 vezes no ultimo minuto. Aguarde um instante e tente de novo.';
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
    -- PLC-66: a foto gravada e o snapshot, nao a coluna crua. Sem o COALESCE,
    -- um freight nulo sobrescrevia o valor anterior e o reenvio do MESMO estado
    -- virava 'mudanca', gravando trilha a cada clique (e estourando o teto).
    freight = COALESCE(EXCLUDED.freight, d.freight),
    discount_percent = EXCLUDED.discount_percent
  RETURNING d.id, (xmax = 0) INTO v_deal_id, v_inserted;

  SELECT * INTO v_deal FROM public.crm_deals d WHERE d.id = v_deal_id;
  v_created := COALESCE(v_inserted, false);

  -- Sem mudanca real nao entra linha na trilha: o botao pode ser reenviado
  -- quantas vezes o vendedor quiser sem encher o historico do orcamento.
  RAISE WARNING 'DBG rol=% uid=% ins=% created=% dealv=% snapv=% dealf=% snapf=%', current_user, v_actor, v_inserted, v_created, v_deal.value, v_snapshot ->> 'value', v_deal.freight, v_snapshot -> 'freight';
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
    -- PLC-66: a trilha nasce do que foi para o CRM (metadata.channel = crm_nativo),
    -- porque e ela que o teto conta. Escrita direta em quote_history e negada ao
    -- papel authenticated (a tabela so tem policy de SELECT); a via autorizada do
    -- sistema e append_quote_history_note, que roda como definer.
    PERFORM public.append_quote_history_note(
      p_quote_id,
      'sync_success',
      CASE WHEN v_created THEN 'Orcamento sincronizado com o CRM' ELSE 'Orcamento atualizado no CRM' END,
      NULL, NULL, NULL,
      jsonb_build_object(
        'channel', 'crm_nativo',
        'deal_id', v_deal.id,
        'products_count', jsonb_array_length(v_products)
      )
    );
    RAISE WARNING 'DBG trilha_total=% dentro=%', (SELECT count(*) FROM public.quote_history), (SELECT count(*) FROM public.quote_history WHERE quote_id = p_quote_id);
    BEGIN
      RAISE WARNING 'DBG antes=% depois=%', v_recent, v_recent;
    END;
  END IF;
  RAISE WARNING 'DBG final=%', (SELECT count(*) FROM public.quote_history);

  RETURN jsonb_build_object('deal_id', v_deal.id, 'created', v_created);
END
$function$;
