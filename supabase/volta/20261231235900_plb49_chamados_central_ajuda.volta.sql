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
DROP FUNCTION IF EXISTS public.support_next_protocol();
DROP FUNCTION IF EXISTS public.is_support_supervisor();
COMMIT;
