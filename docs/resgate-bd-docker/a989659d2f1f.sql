-- Resgatado de volume Docker orfao (esquema a989659d2f1f); NAO e migration.
-- Itens: FUNCTION:tg_ceiling_lock, TRIGGER:trg_ceiling
-- Bancos de origem (exemplos): 597ea06832b4/wr473b (+0)

CREATE FUNCTION public.tg_ceiling_lock() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  PERFORM public._trava_pa_da_verba(NEW.pa_id);
  RETURN NEW;
END $$;
CREATE TRIGGER trg_ceiling BEFORE INSERT OR UPDATE ON public.pa_budgets FOR EACH ROW EXECUTE FUNCTION public.tg_ceiling_lock();
