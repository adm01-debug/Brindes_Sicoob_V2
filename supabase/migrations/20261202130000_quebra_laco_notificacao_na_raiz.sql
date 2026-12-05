-- Quebra na raiz o laço `workspace_notifications` → push → `workspace_notifications`.
--
-- O ciclo, medido em produção (`cfmzkthhgliqelozlmwu`) em 02/12/2026:
--
--   INSERT em public.workspace_notifications
--     → trigger trg_workspace_notification_push (AFTER INSERT)
--     → public.enqueue_notification_push() → net.http_post /functions/v1/send-notification
--     → send-notification gravava OUTRA linha em workspace_notifications
--     → trigger de novo → para sempre
--
-- Números medidos nesta data, antes desta migration:
--
--   title                          linhas  primeira     ultima       usuarios
--   Conexão supabase com erro      79.561  2026-11-24   2026-12-02   2
--   Acesso negado a rota técnica     8.847  2026-09-29   2026-10-31   7
--   Possível abuso em chaves MCP       683  2026-10-07   2026-10-31   2
--   🎉 Novo pedido recebido!             2  2026-09-27   2026-09-27   1
--   Alerta: SLA crítico                  2  2026-10-26   2026-11-27   2
--   Pedido confirmado                    1  2026-10-26   2026-10-26   1
--
-- De 89.096 linhas, **5** são notificação de negócio. Na hora das 05:00 de
-- 02/12 entraram 1.490 linhas com **uma única** `metadata->>'incident_key'`
-- (`connection_down:4300ed07-aaef-4872-a965-04bcef4ca65f`), em pares de ~1,3s,
-- enquanto `cron.job_run_details` registra só **6** execuções do job 39
-- (`connections-health-check`, `7,22,37,52 * * * *`) entre 04:30 e 06:00. Ou
-- seja: o volume não vinha do cron, vinha do próprio ciclo.
--
-- A #593 já fechou o ciclo pelo lado da edge: antes de gravar, `send-notification`
-- procura a linha que o trigger acabou de criar e reaproveita o id
-- (`supabase/functions/_shared/notification-loop-guard.ts`). O que falta é a
-- garantia que não depende de tempo: aquela busca usa uma janela de 120 s, e
-- `enqueue_notification_push()` entrega por `net.http_post`, que é assíncrono.
-- Se a fila do `pg_net` atrasar mais que a janela — e ela atrasa exatamente
-- quando há enxurrada —, a edge não acha a linha, grava outra e o laço reinicia.
--
-- Esta migration faz o trigger ignorar a linha que a própria edge gravou. A edge
-- passa a marcar o que grava com `metadata->>'push_echo'` (no mesmo commit, em
-- `supabase/functions/send-notification/index.ts`), e o trigger sai antes de
-- enfileirar. O ciclo deixa de existir por construção, qualquer que seja o atraso.
--
-- Nada é apagado: as 89.091 linhas de ruído continuam na tabela. Limpeza de
-- histórico é destrutiva e fica com o dono.
--
-- Por que não desligar o trigger: ele é o único caminho de push das notificações
-- de negócio (`enqueue_notification_push` é chamada por ele). Desligar tiraria o
-- push de pedido, aprovação e SLA.

CREATE OR REPLACE FUNCTION public.trg_workspace_notification_push()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $fn$
begin
  -- Eco da própria edge: `send-notification` já entregou o push desta linha.
  -- Enfileirar de novo é o laço. Marca gravada por metadataComEcoDoPush().
  -- `jsonb ? text` devolve NULL quando metadata é NULL, e plpgsql trata NULL
  -- como falso no IF; o coalesce deixa isso explícito em vez de implícito.
  if coalesce(NEW.metadata ? 'push_echo', false) then
    return null;
  end if;

  perform public.enqueue_notification_push(
    NEW.user_id,
    NEW.title,
    NEW.message,
    NEW.type,
    NEW.category,
    NEW.action_url,
    NEW.metadata
  );
  return null;
end;
$fn$;

DO $assercao$
DECLARE
  v_corpo text;
  v_trigger_ativo boolean;
BEGIN
  SELECT pg_get_functiondef(p.oid) INTO v_corpo
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'trg_workspace_notification_push';

  IF v_corpo IS NULL THEN
    RAISE EXCEPTION 'trg_workspace_notification_push() não existe depois do CREATE OR REPLACE';
  END IF;

  IF position('push_echo' in v_corpo) = 0 THEN
    RAISE EXCEPTION 'a trava de eco não ficou no corpo do trigger';
  END IF;

  IF position('enqueue_notification_push' in v_corpo) = 0 THEN
    RAISE EXCEPTION 'o push de negócio foi perdido: enqueue_notification_push saiu do trigger';
  END IF;

  IF position('search_path TO ''pg_catalog'', ''public''' in v_corpo) = 0 THEN
    RAISE EXCEPTION 'SECURITY DEFINER sem search_path fixo: regressão de hardening';
  END IF;

  SELECT t.tgenabled = 'O' INTO v_trigger_ativo
  FROM pg_trigger t
  JOIN pg_class c ON c.oid = t.tgrelid
  WHERE c.relname = 'workspace_notifications'
    AND t.tgname = 'trg_workspace_notification_push'
    AND NOT t.tgisinternal;

  IF v_trigger_ativo IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'o trigger de push não está ativo em workspace_notifications';
  END IF;
END
$assercao$;
