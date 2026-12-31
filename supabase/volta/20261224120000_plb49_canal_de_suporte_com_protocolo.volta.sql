-- Desfaz 20261224120000 (canal de suporte com protocolo).
-- As funcoes que devolvem o TIPO das tabelas saem antes do DROP TABLE; a funcao
-- de atualizacao e a de escrita saem junto.
\set ON_ERROR_STOP on
BEGIN;
DROP FUNCTION IF EXISTS public.support_update_ticket(uuid,text,text,text,boolean);
DROP FUNCTION IF EXISTS public.support_reply_ticket(uuid,text);
DROP FUNCTION IF EXISTS public.support_open_ticket(text,text,text,text,text,text);
DROP TRIGGER IF EXISTS support_tickets_before_write ON public.support_tickets;
DROP FUNCTION IF EXISTS public.support_ticket_before_write();
DROP TABLE IF EXISTS public.support_ticket_events;
DROP TABLE IF EXISTS public.support_tickets;
COMMIT;
