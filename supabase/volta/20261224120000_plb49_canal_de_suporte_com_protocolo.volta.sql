-- Desfaz 20261224120000 (canal de suporte com protocolo).
-- As funcoes que devolvem o TIPO das tabelas saem antes do DROP TABLE; a funcao
-- de atualizacao e a de escrita saem junto.
\set ON_ERROR_STOP on
BEGIN;
DROP FUNCTION IF EXISTS public.support_update_ticket(uuid,text,text,text,boolean);
DROP FUNCTION IF EXISTS public.support_reply_ticket(uuid,text);
DROP FUNCTION IF EXISTS public.support_open_ticket(text,text,text,text,text,text);
-- o trigger some com a tabela; aqui nao se referencia a tabela, que pode ja ter saido
DO $g$ BEGIN IF to_regclass('public.support_tickets') IS NOT NULL THEN DROP TRIGGER IF EXISTS support_tickets_before_write ON public.support_tickets; END IF; END $g$;
DROP FUNCTION IF EXISTS public.support_ticket_before_write();
DO $g$
BEGIN
  IF to_regclass('public.support_ticket_events') IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM public.support_ticket_events) THEN
      RAISE EXCEPTION 'desfazer recusado: support_ticket_events tem dado';
    END IF;
    DROP TABLE public.support_ticket_events;
  END IF;
  IF to_regclass('public.support_tickets') IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM public.support_tickets) THEN
      RAISE EXCEPTION 'desfazer recusado: support_tickets tem dado';
    END IF;
    DROP TABLE public.support_tickets;
  END IF;
END
$g$;
COMMIT;
