# Views


## public.catalog_marketing_term_usage (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.catalog_marketing_terms, public.catalog_product_marketing |
| populada | n/a |
| comentário | Opções editoriais ativas e quantidade real de produtos classificados. |


```sql
SELECT term.id,
    term.category,
    term.slug,
    term.name,
    term.description,
    term.sort_order,
    count(mapping.product_id) AS product_count
   FROM catalog_marketing_terms term
     LEFT JOIN catalog_product_marketing mapping ON mapping.term_id = term.id
  WHERE term.is_active
  GROUP BY term.id;
```

## public.sicoob_budget_audit (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=on |
| depende de | public.pa_budgets, public.postos_atendimento, public.sicoob_orders |
| populada | n/a |
| comentário |  |


```sql
SELECT pb.pa_id,
    pa.nome AS pa_nome,
    pb.ano,
    pb.mes,
    pb.verba_total,
    pb.verba_consumida AS verba_registrada,
    COALESCE(sum(so.total_amount), 0::numeric) AS verba_calculada_pedidos,
    pb.verba_consumida - COALESCE(sum(so.total_amount), 0::numeric) AS discrepancia
   FROM pa_budgets pb
     JOIN postos_atendimento pa ON pb.pa_id = pa.id
     LEFT JOIN sicoob_orders so ON so.pa_id = pb.pa_id AND (so.status = ANY (ARRAY['confirmed'::text, 'logistic'::text, 'in_production'::text, 'in_separation'::text, 'in_transit'::text, 'delivered'::text, 'completed'::text])) AND EXTRACT(year FROM so.created_at) = pb.ano::numeric AND EXTRACT(month FROM so.created_at) = pb.mes::numeric
  GROUP BY pb.id, pa.nome;
```

## public.sicoob_order_artwork_version_changes (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=on |
| depende de | public.sicoob_order_artwork_versions |
| populada | n/a |
| comentário |  |


```sql
SELECT cur.id,
    cur.order_id,
    cur.sicoob_order_item_id,
    cur.version,
    cur.status,
    cur.is_latest,
    cur.mockup_id,
    prev.id AS previous_id,
    prev.version AS previous_version,
    prev.status AS previous_status,
    prev.file_sha256 AS previous_file_sha256,
    prev.personalization_snapshot AS previous_personalization_snapshot,
    prev.id IS NOT NULL AS has_previous,
    prev.id IS NOT NULL AND prev.file_sha256 IS DISTINCT FROM cur.file_sha256 AS file_changed,
    prev.id IS NOT NULL AND prev.personalization_snapshot IS DISTINCT FROM cur.personalization_snapshot AS specification_changed,
    cur.created_at
   FROM sicoob_order_artwork_versions cur
     LEFT JOIN LATERAL ( SELECT p.id,
            p.version,
            p.status,
            p.file_sha256,
            p.personalization_snapshot
           FROM sicoob_order_artwork_versions p
          WHERE p.order_id = cur.order_id AND COALESCE(p.sicoob_order_item_id, p.order_id) = COALESCE(cur.sicoob_order_item_id, cur.order_id) AND p.version < cur.version
          ORDER BY p.version DESC
         LIMIT 1) prev ON true;
```

## public.sicoob_order_settlement_audit (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=on |
| depende de | public.sicoob_delivery_allocations, public.sicoob_order_invoices, public.sicoob_order_items, public.sicoob_order_payments, public.sicoob_orders |
| populada | n/a |
| comentário | PLB-43 - conciliacao tripla por pedido: valor faturado, valor pago e recebimento fisico. `quitado` so e verdadeiro com documento, pagamento e recebimento completos. |


```sql
WITH faturamento AS (
         SELECT i.order_id,
            sum(COALESCE(i.amount, 0::numeric)) AS valor_faturado
           FROM sicoob_order_invoices i
          GROUP BY i.order_id
        ), pagamento AS (
         SELECT p.order_id,
            sum(
                CASE
                    WHEN p.status = 'paid'::text THEN p.amount
                    ELSE 0::numeric
                END) AS valor_pago,
            sum(
                CASE
                    WHEN p.status = ANY (ARRAY['pending'::text, 'overdue'::text]) THEN p.amount
                    ELSE 0::numeric
                END) AS valor_pendente
           FROM sicoob_order_payments p
          GROUP BY p.order_id
        ), recebimento AS (
         SELECT oi.order_id,
            sum(a.quantity) AS quantidade_alocada,
            sum(a.received_quantity) AS quantidade_recebida,
            sum(a.damaged_quantity) AS quantidade_avariada,
            sum(a.missing_quantity) AS quantidade_faltante
           FROM sicoob_delivery_allocations a
             JOIN sicoob_order_items oi ON oi.id = a.order_item_id
          GROUP BY oi.order_id
        ), base AS (
         SELECT so.id AS order_id,
            so.order_number,
            so.pa_id,
            so.status,
            COALESCE(so.total_amount, 0::numeric) AS total_amount,
            EXTRACT(year FROM so.created_at)::integer AS ano,
            EXTRACT(month FROM so.created_at)::integer AS mes,
            COALESCE(f.valor_faturado, 0::numeric) AS valor_faturado,
            COALESCE(p.valor_pago, 0::numeric) AS valor_pago,
            COALESCE(p.valor_pendente, 0::numeric) AS valor_pendente,
            COALESCE(r.quantidade_alocada, 0::bigint) AS quantidade_alocada,
            COALESCE(r.quantidade_recebida, 0::bigint) AS quantidade_recebida,
            COALESCE(r.quantidade_avariada, 0::bigint) AS quantidade_avariada,
            COALESCE(r.quantidade_faltante, 0::bigint) AS quantidade_faltante
           FROM sicoob_orders so
             LEFT JOIN faturamento f ON f.order_id = so.id
             LEFT JOIN pagamento p ON p.order_id = so.id
             LEFT JOIN recebimento r ON r.order_id = so.id
        )
 SELECT order_id,
    order_number,
    pa_id,
    status,
    total_amount,
    ano,
    mes,
    valor_faturado,
    valor_pago,
    valor_pendente,
    quantidade_alocada,
    quantidade_recebida,
    quantidade_avariada,
    quantidade_faltante,
        CASE
            WHEN quantidade_alocada = 0 THEN 'sem_alocacao'::text
            WHEN quantidade_recebida = 0 THEN 'pendente'::text
            WHEN (quantidade_recebida + quantidade_avariada + quantidade_faltante) >= quantidade_alocada THEN 'completo'::text
            ELSE 'parcial'::text
        END AS estado_recebimento,
    abs(valor_faturado - total_amount) <= 0.005 AS documento_ok,
    abs(valor_pago - total_amount) <= 0.005 AS pagamento_ok,
        CASE
            WHEN quantidade_alocada = 0 THEN false
            WHEN (quantidade_recebida + quantidade_avariada + quantidade_faltante) >= quantidade_alocada THEN true
            ELSE false
        END AS recebimento_ok,
    abs(valor_faturado - total_amount) <= 0.005 AND abs(valor_pago - total_amount) <= 0.005 AND quantidade_alocada > 0 AND (quantidade_recebida + quantidade_avariada + quantidade_faltante) >= quantidade_alocada AS quitado
   FROM base b;
```

## public.telemetry_query_performance (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=on |
| depende de | public.query_telemetry |
| populada | n/a |
| comentário |  |


```sql
SELECT id,
    operation,
    table_name,
    duration_ms,
    severity,
    error_message,
    user_id,
    created_at
   FROM query_telemetry;
```

## public.v_full_scope_grants (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=on |
| depende de | public.profiles, public.step_up_audit_log |
| populada | n/a |
| comentário | Histórico completo de concessões de FULL scope (chaves MCP com escopo *). Restringida via RLS herdada de step_up_audit_log: apenas dev ou o próprio usuário. |


```sql
SELECT sual.id AS audit_id,
    sual.created_at AS granted_at,
    sual.user_id AS granted_to_user_id,
    p.full_name AS granted_to_name,
    audit_actor_email(sual.user_id)::character varying(255) AS granted_to_email,
    sual.action AS step_up_action,
    sual.metadata ->> 'operation'::text AS operation,
    (sual.metadata ->> 'key_id'::text)::uuid AS key_id,
    sual.metadata ->> 'key_prefix'::text AS key_prefix,
    (sual.metadata ->> 'expires_at'::text)::timestamp with time zone AS key_expires_at,
    sual.metadata ->> 'justification'::text AS justification,
    sual.challenge_id,
    sual.token_id,
    sual.ip_address,
    sual.user_agent,
    sual.metadata ->> 'request_id'::text AS request_id,
    sual.metadata -> 'verifications'::text AS verifications_applied,
    sual.metadata -> 'extra'::text AS extra
   FROM step_up_audit_log sual
     LEFT JOIN profiles p ON p.user_id = sual.user_id
  WHERE sual.event_type = 'full_scope_granted'::text;
```

## public.v_sicoob_hierarchy (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=on |
| depende de | public.cooperativas, public.postos_atendimento, public.sicoob_centrais, public.sicoob_temas |
| populada | n/a |
| comentário |  |


```sql
SELECT c.id AS central_id,
    c.name AS central_name,
    c.primary_color AS central_color,
    s.id AS singular_id,
    s.nome AS singular_name,
    s.codigo AS singular_code,
    s.sicoob_tema_id AS tema_id,
    t.name AS tema_name,
    pa.id AS pa_id,
    pa.nome AS pa_name,
    pa.codigo AS pa_code
   FROM sicoob_centrais c
     JOIN cooperativas s ON s.central_id = c.id
     JOIN postos_atendimento pa ON pa.cooperativa_id = s.id
     LEFT JOIN sicoob_temas t ON s.sicoob_tema_id = t.id;
```
