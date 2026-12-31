-- Desfazer de 20261231235900_plb49_chamados_central_ajuda.sql (PLB-49 / PLB-12).
-- Ordem importa: support_open_ticket e support_reply_ticket devolvem o TIPO das
-- tabelas, entao saem antes do DROP TABLE; is_support_supervisor() sustenta as
-- policies, entao sai depois.
\set ON_ERROR_STOP on
BEGIN;
DROP FUNCTION IF EXISTS public.support_request_technical_analysis(text,text,text[],text);
DROP FUNCTION IF EXISTS public.support_reply_ticket(uuid,text,text);
DROP FUNCTION IF EXISTS public.support_open_ticket(text,text,text,text,text,text);
DROP FUNCTION IF EXISTS public.support_update_ticket(uuid,text,text,text,boolean);
DROP TABLE IF EXISTS public.support_ticket_events;
DROP TABLE IF EXISTS public.support_tickets;
DROP FUNCTION IF EXISTS public.support_next_protocol();
DROP FUNCTION IF EXISTS public.is_support_supervisor();
COMMIT;
