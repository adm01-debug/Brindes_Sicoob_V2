-- Resgatado de volume Docker orfao (esquema d5af83bd9679); NAO e migration.
-- Itens: TRIGGER:tr_fail_reorder_item, FUNCTION:fail_reorder_item
-- Bancos de origem (exemplos): 640417e4f643/postgres (+0)

CREATE FUNCTION public.fail_reorder_item() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
      BEGIN
        IF NEW.product_name = 'FALHA FORÇADA' THEN RAISE EXCEPTION 'falha sintética de item'; END IF;
        RETURN NEW;
      END; $$;
CREATE TRIGGER tr_fail_reorder_item BEFORE INSERT ON public.quote_items FOR EACH ROW EXECUTE FUNCTION public.fail_reorder_item();
