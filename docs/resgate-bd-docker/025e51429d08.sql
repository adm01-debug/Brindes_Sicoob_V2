-- Resgatado de volume Docker orfao (esquema 025e51429d08); NAO e migration.
-- Itens: TRIGGER:tg_sonda_teto
-- Bancos de origem (exemplos): ed211423199f/postgres (+0)

CREATE TRIGGER tg_sonda_teto BEFORE INSERT ON public.pa_budgets FOR EACH ROW EXECUTE FUNCTION public.qa_tg_teto();
