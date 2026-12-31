-- PLA-T046: catálogo de eventos e intenção transacional das notificações.
--
-- Dois problemas reais encontrados:
--
-- 1. `notify_internal_event` (SIC-114) nunca funcionou. Ela resolvia os
--    destinatários com `JOIN public.roles r ON r.id = p.role_id`, mas a tabela
--    `public.roles` não existe e `public.profiles` não tem coluna `role_id`.
--    Toda chamada estourava com "relation public.roles does not exist" — e o
--    serviço do front engole a exceção (`catch` + console.error), então arte
--    parada, avaria e remessa nunca avisaram ninguém desde que foram criadas.
--    A autoridade de papel neste banco é `user_roles` + `has_role()`, e é
--    para lá que a função passa a olhar.
--
-- (Conferido antes de mexer: solicitação e decisão de desconto **já** são
--  transacionais pelo trigger `notify_discount_approval_request`
--  (20260414193435:134-197), que grava em `workspace_notifications` na mesma
--  transação da RPC. Nada a corrigir ali — o que existe no navegador é
--  redundância, não a única via.)
--
-- O catálogo fica em `notification_event_catalog` — uma linha por evento, com
-- destino, prioridade e canal. Não substitui as tabelas de entrega: descreve o
-- contrato para que um evento novo não nasça espalhado dentro de componente.

-- [SICOOB] BEGIN; removido: o aplicador ja aplica tudo em transacao atomica

-- 1. Catálogo -----------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.notification_event_catalog (
  evento text PRIMARY KEY,
  origem text NOT NULL,
  descricao text NOT NULL,
  papeis_destino text[] NOT NULL,
  tipo text NOT NULL DEFAULT 'info',
  categoria text NOT NULL,
  prioridade integer NOT NULL DEFAULT 0,
  canais text[] NOT NULL DEFAULT ARRAY['in_app']::text[],
  transacional boolean NOT NULL DEFAULT false,
  ativo boolean NOT NULL DEFAULT true,
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT notification_event_catalog_tipo_check CHECK (tipo IN ('info', 'success', 'warning', 'error')),
  CONSTRAINT notification_event_catalog_prioridade_check CHECK (prioridade BETWEEN 0 AND 10),
  CONSTRAINT notification_event_catalog_canais_check CHECK (canais <@ ARRAY['in_app', 'email']::text[]),
  CONSTRAINT notification_event_catalog_papeis_check CHECK (array_length(papeis_destino, 1) BETWEEN 1 AND 8)
);

COMMENT ON TABLE public.notification_event_catalog IS
  'PLA-T046: contrato de cada evento notificavel — quem recebe, por onde e com qual urgencia.';
COMMENT ON COLUMN public.notification_event_catalog.transacional IS
  'true = o aviso e gravado na mesma transacao do fato que o originou (nunca se perde).';

INSERT INTO public.notification_event_catalog
  (evento, origem, descricao, papeis_destino, tipo, categoria, prioridade, canais, transacional)
VALUES
  ('desconto_solicitado', 'orcamentos', 'Vendedor pede desconto acima da propria alcada',
   ARRAY['admin', 'manager'], 'warning', 'discount', 9, ARRAY['in_app', 'email'], true),
  ('desconto_decidido', 'orcamentos', 'Gestor aprova ou rejeita o desconto pedido',
   ARRAY['vendedor'], 'success', 'discount', 7, ARRAY['in_app'], true),
  ('arte_aguardando_decisao', 'compras', 'Arte do pedido esperando aprovacao ou recusa',
   ARRAY['admin', 'manager'], 'warning', 'arte', 8, ARRAY['in_app'], false),
  ('arte_decidida', 'compras', 'Arte aprovada ou recusada',
   ARRAY['vendedor'], 'info', 'arte', 5, ARRAY['in_app'], false),
  ('documento_disponivel', 'compras', 'Documento do pedido ficou disponivel',
   ARRAY['vendedor'], 'info', 'documento', 4, ARRAY['in_app'], false),
  ('remessa_em_transito', 'compras', 'Pedido saiu para entrega',
   ARRAY['vendedor'], 'info', 'remessa', 2, ARRAY['in_app'], false),
  ('remessa_entregue', 'compras', 'Pedido entregue',
   ARRAY['vendedor'], 'success', 'remessa', 3, ARRAY['in_app'], false),
  ('ocorrencia_aberta', 'compras', 'Ocorrencia aberta no pedido',
   ARRAY['admin', 'manager'], 'error', 'ocorrencia', 10, ARRAY['in_app'], false),
  ('ocorrencia_resolvida', 'compras', 'Ocorrencia do pedido resolvida',
   ARRAY['vendedor'], 'success', 'ocorrencia', 5, ARRAY['in_app'], false)
ON CONFLICT (evento) DO UPDATE
  SET origem = EXCLUDED.origem,
      descricao = EXCLUDED.descricao,
      papeis_destino = EXCLUDED.papeis_destino,
      tipo = EXCLUDED.tipo,
      categoria = EXCLUDED.categoria,
      prioridade = EXCLUDED.prioridade,
      canais = EXCLUDED.canais,
      transacional = EXCLUDED.transacional,
      atualizado_em = now();

ALTER TABLE public.notification_event_catalog ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS notification_event_catalog_leitura ON public.notification_event_catalog;
CREATE POLICY notification_event_catalog_leitura ON public.notification_event_catalog
  FOR SELECT TO authenticated
  USING (true);
-- Sem policy de escrita: o catalogo so muda por migration. Um evento novo que
-- precise de destino diferente entra aqui, nao num insert de tela.

GRANT SELECT ON public.notification_event_catalog TO authenticated;
GRANT ALL ON public.notification_event_catalog TO service_role;
REVOKE INSERT, UPDATE, DELETE ON public.notification_event_catalog FROM anon, authenticated;

-- [SICOOB] COMMIT; removido: o aplicador ja aplica tudo em transacao atomica

-- [SICOOB] BEGIN; removido: o aplicador ja aplica tudo em transacao atomica

-- 2. Conserto da resolucao de destinatario (SIC-114 nunca funcionou) ----------

CREATE OR REPLACE FUNCTION public.notify_internal_event(
  p_title TEXT,
  p_message TEXT,
  p_type TEXT DEFAULT 'info',
  p_category TEXT DEFAULT 'sistema',
  p_priority INT DEFAULT 0,
  p_channels TEXT[] DEFAULT ARRAY['in_app']::TEXT[],
  p_action_url TEXT DEFAULT NULL,
  p_source_system TEXT DEFAULT 'compras',
  p_source_entity_type TEXT DEFAULT NULL,
  p_source_entity_id UUID DEFAULT NULL,
  p_roles TEXT[] DEFAULT ARRAY['admin','manager']::TEXT[]
)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_caller UUID := auth.uid();
  v_total INT := 0;
  v_papeis public.app_role[];
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'notify_internal_event: sessao obrigatoria';
  END IF;

  IF p_title IS NULL OR btrim(p_title) = '' OR p_message IS NULL OR btrim(p_message) = '' THEN
    RAISE EXCEPTION 'notify_internal_event: titulo e mensagem sao obrigatorios';
  END IF;

  -- A autoridade de papel neste banco e `user_roles` (enum `app_role`), nao
  -- `profiles.role_id` — que nem existe. Papel desconhecido e ignorado em vez
  -- de derrubar a chamada: perder o aviso seria pior que perder o papel.
  SELECT COALESCE(array_agg(DISTINCT r::public.app_role), ARRAY[]::public.app_role[])
    INTO v_papeis
    FROM unnest(p_roles) AS r
   -- O cast e avaliado antes do WHERE, entao o filtro tambem nao pode
   -- converter: compara contra o enum como texto.
   WHERE r IN (SELECT unnest(enum_range(NULL::public.app_role))::text);

  WITH destinatarios AS (
    SELECT DISTINCT ur.user_id
    FROM public.user_roles ur
    JOIN public.profiles p ON p.user_id = ur.user_id
    WHERE ur.role = ANY (v_papeis)
      AND ur.user_id <> v_caller
      AND p.deleted_at IS NULL
      AND COALESCE(p.is_active, true)
  ), inseridos AS (
    INSERT INTO public.notifications (
      user_id, title, message, type, category, source_system,
      source_entity_type, source_entity_id, channels, priority, action_url
    )
    SELECT
      d.user_id, p_title, p_message, p_type, p_category, p_source_system,
      p_source_entity_type, p_source_entity_id, p_channels, p_priority, p_action_url
    FROM destinatarios d
    RETURNING 1
  )
  SELECT count(*) INTO v_total FROM inseridos;

  RETURN v_total;
END;
$function$;

COMMENT ON FUNCTION public.notify_internal_event(TEXT, TEXT, TEXT, TEXT, INT, TEXT[], TEXT, TEXT, TEXT, UUID, TEXT[])
  IS 'PLA-T046: grava um aviso para os usuarios dos papeis indicados (o chamador fica de fora). Resolve o papel por user_roles/has_role, a autoridade real do banco.';

REVOKE ALL ON FUNCTION public.notify_internal_event(TEXT, TEXT, TEXT, TEXT, INT, TEXT[], TEXT, TEXT, TEXT, UUID, TEXT[])
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.notify_internal_event(TEXT, TEXT, TEXT, TEXT, INT, TEXT[], TEXT, TEXT, TEXT, UUID, TEXT[])
  TO authenticated, service_role;

-- [SICOOB] COMMIT; removido: o aplicador ja aplica tudo em transacao atomica
