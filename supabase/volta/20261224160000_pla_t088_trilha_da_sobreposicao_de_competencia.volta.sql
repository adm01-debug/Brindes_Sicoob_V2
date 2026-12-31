-- Desfaz 20261224160000 (trilha da sobreposicao de competencia).
-- Devolve o encerramento sem motivo declarado; a assinatura com motivo sai.
\set ON_ERROR_STOP on
BEGIN;
DROP FUNCTION IF EXISTS public.pa_budget_close_competence(uuid,integer,integer,boolean,boolean,text);
COMMIT;
