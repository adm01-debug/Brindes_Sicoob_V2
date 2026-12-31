-- SIC-113: avisos de desconto e de comentario nascem na transacao do evento,
-- nao no navegador.
--
-- Estado em producao (cfmzkthhgliqelozlmwu, 26/12/2026): a unica policy de
-- INSERT de workspace_notifications exige user_id = auth.uid(). Os inserts que
-- o front fazia para OUTRA pessoa (mencao em pedido, comentario de orcamento,
-- decisao de desconto) eram recusados. O desconto ja tinha trigger no servidor;
-- os dois comentarios nao avisavam ninguem.
--
-- Deduplicacao: uma linha por destinatario e por evento (metadata.dedupe_key).
-- A linha de eco da edge send-notification (metadata.push_echo) copia o
-- metadata da original e fica fora do indice, senao a entrega atrasada falharia.

CREATE UNIQUE INDEX IF NOT EXISTS uq_workspace_notifications_dedupe
  ON public.workspace_notifications (user_id, (metadata->>'dedupe_key'))
  WHERE metadata->>'dedupe_key' IS NOT NULL AND NOT (metadata ? 'push_echo');

-- Desconto. Parte da definicao viva de producao; segue avisando os admins, agora
-- so os ativos. Entra: chave de deduplicacao, link para o orcamento e o registro de markup de
-- negociacao (o insert do navegador em admin_audit_log era recusado pela RLS).
CREATE OR REPLACE FUNCTION public.notify_discount_approval_request()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_seller_name text;
  v_quote public.quotes%ROWTYPE;
  v_markup numeric;
BEGIN
  IF TG_OP = 'INSERT' AND NEW.status = 'pending' THEN
    SELECT full_name INTO v_seller_name FROM public.profiles WHERE user_id = NEW.seller_id;
    SELECT * INTO v_quote FROM public.quotes WHERE id = NEW.quote_id;
    v_markup := COALESCE(v_quote.negotiation_markup_percent, 0);

    IF v_markup > 0 THEN
      INSERT INTO public.admin_audit_log (user_id, action, resource_type, resource_id, details)
      VALUES (
        NEW.seller_id, 'quote_negotiation_markup_applied', 'quote', NEW.quote_id::text,
        jsonb_build_object(
          'negotiation_markup_percent', v_markup,
          'real_discount_percent', v_quote.real_discount_percent,
          'max_allowed_percent', NEW.max_allowed_percent,
          'request_id', NEW.id,
          'context', 'discount_approval_request'
        )
      );
    END IF;

    INSERT INTO public.workspace_notifications (
      user_id, title, message, type, category, action_url, metadata
    )
    SELECT DISTINCT
      ur.user_id,
      '⚠️ Desconto acima do limite',
      COALESCE(v_seller_name, 'Vendedor') || ' solicitou ' || NEW.requested_discount_percent
        || '% de desconto no orçamento ' || COALESCE(v_quote.quote_number, '')
        || ' (limite: ' || NEW.max_allowed_percent || '%'
        || CASE WHEN v_markup > 0 THEN ', markup +' || v_markup || '%' ELSE '' END
        || ').',
      'warning',
      'quotes',
      '/admin/aprovacoes-desconto',
      jsonb_build_object(
        'quote_id', NEW.quote_id, 'request_id', NEW.id,
        'dedupe_key', 'discount_request:' || NEW.id
      )
    FROM public.user_roles ur
    WHERE ur.role = 'admin'
      AND public.sicoob_actor_is_active(ur.user_id)
    ON CONFLICT DO NOTHING;
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.status = 'pending' AND NEW.status IN ('approved', 'rejected') THEN
    SELECT * INTO v_quote FROM public.quotes WHERE id = NEW.quote_id;

    INSERT INTO public.workspace_notifications (
      user_id, title, message, type, category, action_url, metadata
    )
    VALUES (
      NEW.seller_id,
      CASE WHEN NEW.status = 'approved' THEN '✅ Desconto aprovado!' ELSE '❌ Desconto recusado' END,
      'Seu desconto de ' || NEW.requested_discount_percent || '% no orçamento '
        || COALESCE(v_quote.quote_number, '')
        || CASE WHEN NEW.status = 'approved' THEN ' foi aprovado.'
             ELSE ' foi recusado.' || COALESCE(' Motivo: ' || NEW.admin_notes, '') END,
      CASE WHEN NEW.status = 'approved' THEN 'success' ELSE 'warning' END,
      'quotes',
      '/orcamentos/' || NEW.quote_id,
      jsonb_build_object(
        'quote_id', NEW.quote_id, 'request_id', NEW.id,
        'dedupe_key', 'discount_decision:' || NEW.id || ':' || NEW.status
      )
    )
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN NEW;
END;
$function$;

-- "@Nome" no texto, devolvendo SOMENTE ids que o chamador ja autorizou.
-- Para cada "@", vence o nome com mais palavras iguais ao que foi digitado
-- ("@Ana de Souza" nao avisa "Ana de Lima"); no empate, vale o nome completo.
-- Sem nome inteiro nem duas palavras, a primeira palavra casa com qualquer parte
-- do nome. A partir de duas palavras o citado sem autorizacao tambem disputa:
-- o aviso dele nao "escorrega" para um homonimo autorizado.
CREATE OR REPLACE FUNCTION public.notification_mentioned_users(p_content text, p_candidates uuid[])
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  WITH citacao AS (
    SELECT
      c.posicao,
      regexp_split_to_array(
        regexp_replace(lower(c.m[1]), '[._-]+([[:blank:]]|$)', '\1', 'g'), '[[:blank:]]+'
      ) AS palavras
    FROM regexp_matches(
      p_content,
      '(?:^|[^[:alnum:]])@([[:alpha:]][[:alnum:]._''-]*(?:[[:blank:]]+[[:alnum:]][[:alnum:]._''-]*){0,7})',
      'g'
    ) WITH ORDINALITY AS c(m, posicao)
  ),
  perfil AS (
    SELECT
      p.user_id,
      p.user_id = ANY(p_candidates) AS autorizado,
      regexp_split_to_array(
        regexp_replace(
          btrim(regexp_replace(lower(p.full_name), '[[:space:]]+', ' ', 'g')),
          '[._-]+( |$)', '\1', 'g'
        ), ' '
      ) AS partes
    FROM public.profiles p
    WHERE btrim(COALESCE(p.full_name, '')) <> ''
      AND (p.user_id = ANY(p_candidates) OR (p.is_active IS TRUE AND p.deleted_at IS NULL))
  ),
  pontuado AS (
    SELECT
      c.posicao,
      k.user_id,
      k.autorizado,
      char_length(c.palavras[1]) AS tamanho_primeira,
      GREATEST(x.prefixo, CASE WHEN c.palavras[1] = ANY(k.partes) THEN 1 ELSE 0 END) AS nivel,
      x.prefixo = cardinality(k.partes) AS completo
    FROM citacao c
    CROSS JOIN perfil k
    CROSS JOIN LATERAL (
      SELECT count(*)::int AS prefixo
      FROM generate_series(1, LEAST(cardinality(k.partes), cardinality(c.palavras))) AS i
      WHERE k.partes[1:i] = c.palavras[1:i]
    ) AS x
  ),
  ordenado AS (
    SELECT
      user_id,
      autorizado,
      rank() OVER (PARTITION BY posicao ORDER BY nivel DESC, completo DESC) AS ordem
    FROM pontuado
    WHERE nivel >= 2 OR (nivel = 1 AND autorizado AND tamanho_primeira >= 2)
  )
  SELECT DISTINCT user_id FROM ordenado WHERE ordem = 1 AND autorizado;
$function$;

-- Comentario de orcamento: participantes da conversa e citados. So recebe quem
-- enxerga o orcamento pela RLS de quotes e le o comentario: vendedor dono,
-- admin, dev, manager, ou supervisor da organizacao do orcamento. A consulta a
-- organization_members e direta porque get_user_org_ids() so responde pelo
-- proprio usuario logado, e aqui o logado e o autor.
CREATE OR REPLACE FUNCTION public.notify_quote_comment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_quote public.quotes%ROWTYPE;
  v_readers uuid[];
  v_mentioned uuid[];
BEGIN
  SELECT * INTO v_quote FROM public.quotes q WHERE q.id::text = NEW.quote_id;
  IF v_quote.id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT array_agg(p.user_id) INTO v_readers
  FROM public.profiles p
  WHERE p.user_id IS DISTINCT FROM NEW.user_id
    AND p.is_active IS TRUE
    AND p.deleted_at IS NULL
    AND (
      p.user_id = v_quote.seller_id
      OR public.has_role(p.user_id, 'admin'::public.app_role)
      OR public.has_role(p.user_id, 'dev'::public.app_role)
      OR public.has_role(p.user_id, 'manager'::public.app_role)
      OR (
        public.has_role(p.user_id, 'supervisor'::public.app_role)
        AND (v_quote.organization_id IS NULL OR EXISTS (
          SELECT 1 FROM public.organization_members m
          WHERE m.user_id = p.user_id AND m.organization_id = v_quote.organization_id
        ))
      )
    );

  IF position('@' IN NEW.content) > 0 THEN
    SELECT array_agg(m) INTO v_mentioned
    FROM public.notification_mentioned_users(NEW.content, v_readers) AS m;
  END IF;
  v_mentioned := COALESCE(v_mentioned, '{}'::uuid[]);

  INSERT INTO public.workspace_notifications (
    user_id, title, message, type, category, action_url, metadata
  )
  SELECT
    r.user_id,
    CASE
      WHEN r.user_id = ANY(v_mentioned) THEN 'Você foi mencionado em um orçamento'
      WHEN NEW.parent_id IS NOT NULL THEN 'Nova resposta em orçamento'
      ELSE 'Novo comentário em orçamento'
    END,
    CASE WHEN char_length(NEW.content) > 60 THEN left(NEW.content, 60) || '…' ELSE NEW.content END,
    CASE WHEN r.user_id = ANY(v_mentioned) THEN 'quote_mention' ELSE 'quote_comment' END,
    'quotes',
    '/orcamentos/' || v_quote.id,
    jsonb_build_object(
      'quote_id', v_quote.id, 'comment_id', NEW.id,
      'dedupe_key', 'quote_comment:' || NEW.id
    )
  FROM unnest(v_readers) AS r(user_id)
  WHERE r.user_id = ANY(v_mentioned)
    OR EXISTS (
      SELECT 1 FROM public.quote_comments c
      WHERE c.quote_id = NEW.quote_id AND c.user_id = r.user_id
    )
  ON CONFLICT DO NOTHING;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_notify_quote_comment ON public.quote_comments;
CREATE TRIGGER trg_notify_quote_comment
AFTER INSERT ON public.quote_comments
FOR EACH ROW EXECUTE FUNCTION public.notify_quote_comment();

-- Comentario de pedido: so mencoes (como no SIC-115). A aba de comentarios do
-- portal Sicoob grava em sicoob_order_comments; a de /pedidos, em order_comments.
-- So recebe quem enxerga o pedido pela RLS da respectiva tabela.
CREATE OR REPLACE FUNCTION public.notify_order_comment_mentions()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_org_id uuid;
  v_url text;
  v_author_name text;
  v_candidates uuid[];
BEGIN
  IF position('@' IN NEW.content) = 0 THEN
    RETURN NEW;
  END IF;

  IF TG_TABLE_NAME = 'sicoob_order_comments' THEN
    v_url := '/sicoob/pedidos/' || NEW.order_id;
    -- Gestores do sugestor de mencao. admin, dev, supervisor e manager veem
    -- todo pedido Sicoob; gerente_pa, so os do proprio PA.
    SELECT array_agg(p.user_id) INTO v_candidates
    FROM public.profiles p
    WHERE p.user_id IS DISTINCT FROM NEW.author_id
      AND p.is_active IS TRUE
      AND p.deleted_at IS NULL
      AND (
        public.has_role(p.user_id, 'admin'::public.app_role)
        OR public.has_role(p.user_id, 'dev'::public.app_role)
        OR public.has_role(p.user_id, 'manager'::public.app_role)
        OR public.has_role(p.user_id, 'supervisor'::public.app_role)
        OR (
          public.has_role(p.user_id, 'gerente_pa'::public.app_role)
          AND public.sicoob_actor_can_manage_fulfillment(p.user_id, NEW.order_id)
        )
      );
  ELSE
    v_url := '/pedidos/' || NEW.order_id;
    SELECT o.organization_id INTO v_org_id FROM public.orders o WHERE o.id = NEW.order_id;
    SELECT array_agg(p.user_id) INTO v_candidates
    FROM public.profiles p
    WHERE p.user_id IS DISTINCT FROM NEW.author_id
      AND p.is_active IS TRUE
      AND p.deleted_at IS NULL
      AND (
        public.has_role(p.user_id, 'admin'::public.app_role)
        OR public.has_role(p.user_id, 'dev'::public.app_role)
        OR public.has_role(p.user_id, 'manager'::public.app_role)
        OR (
          public.has_role(p.user_id, 'supervisor'::public.app_role)
          AND (v_org_id IS NULL OR EXISTS (
            SELECT 1 FROM public.organization_members m
            WHERE m.user_id = p.user_id AND m.organization_id = v_org_id
          ))
        )
      );
  END IF;

  SELECT full_name INTO v_author_name FROM public.profiles WHERE user_id = NEW.author_id;

  INSERT INTO public.workspace_notifications (
    user_id, title, message, type, category, action_url, metadata
  )
  SELECT
    m,
    COALESCE(NULLIF(btrim(v_author_name), ''), 'Alguém') || ' mencionou você em um pedido',
    CASE WHEN char_length(NEW.content) > 140 THEN left(NEW.content, 140) || '…' ELSE NEW.content END,
    'info',
    'order_mention',
    v_url,
    jsonb_build_object(
      'source', TG_TABLE_NAME, 'order_id', NEW.order_id, 'comment_id', NEW.id,
      'author_id', NEW.author_id, 'is_internal', NEW.is_internal,
      'dedupe_key', 'order_comment_mention:' || NEW.id
    )
  FROM public.notification_mentioned_users(NEW.content, v_candidates) AS m
  ON CONFLICT DO NOTHING;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_notify_order_comment_mentions ON public.order_comments;
CREATE TRIGGER trg_notify_order_comment_mentions
AFTER INSERT ON public.order_comments
FOR EACH ROW EXECUTE FUNCTION public.notify_order_comment_mentions();

DROP TRIGGER IF EXISTS trg_notify_sicoob_order_comment_mentions ON public.sicoob_order_comments;
CREATE TRIGGER trg_notify_sicoob_order_comment_mentions
AFTER INSERT ON public.sicoob_order_comments
FOR EACH ROW EXECUTE FUNCTION public.notify_order_comment_mentions();

-- Funcoes internas: nenhuma e chamavel pelo cliente.
REVOKE ALL ON FUNCTION public.notify_discount_approval_request() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.notification_mentioned_users(text, uuid[]) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.notify_quote_comment() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.notify_order_comment_mentions() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.notification_mentioned_users(text, uuid[]) TO service_role;
