-- Desfaz 20261224170000 (analise tecnica de produto sem ficha).
\set ON_ERROR_STOP on
BEGIN;
DROP FUNCTION IF EXISTS public.support_request_technical_analysis(text,text,text[],text);
COMMIT;
