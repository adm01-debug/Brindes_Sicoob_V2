-- Desfazer de 20261231235900_plb49_chamados_central_ajuda.sql (PLB-49 / PLB-12).
-- Ordem importa: as policies das tabelas dependem de is_support_supervisor(),
-- entao as tabelas saem primeiro.
\set ON_ERROR_STOP on
BEGIN;
DROP FUNCTION IF EXISTS public.support_reply_ticket(uuid,text,text);
DROP FUNCTION IF EXISTS public.support_open_ticket(text,text,text,text,text,text);
DROP TABLE IF EXISTS public.support_ticket_events;
DROP TABLE IF EXISTS public.support_tickets;
DROP FUNCTION IF EXISTS public.support_request_technical_analysis(text,text,text[],text);
DROP FUNCTION IF EXISTS public.support_reply_ticket(uuid,text,text);
DROP FUNCTION IF EXISTS public.support_open_ticket(text,text,text,text,text,text);
DROP FUNCTION IF EXISTS public.support_next_protocol();
DROP FUNCTION IF EXISTS public.is_support_supervisor();
COMMIT;