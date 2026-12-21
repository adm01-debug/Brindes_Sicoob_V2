-- Resgatado de volume Docker orfao (esquema 5425ebb81fb4); NAO e migration.
-- Itens: TRIGGER:tr_fail_kit_quote_item, FUNCTION:fail_kit_quote_item
-- Bancos de origem (exemplos): cba0bd2e33bb/postgres (+0)

CREATE FUNCTION public.fail_kit_quote_item() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
      BEGIN
        IF NEW.product_name = 'FALHA FORÇADA' THEN RAISE EXCEPTION 'falha sintética de item'; END IF;
        RETURN NEW;
      END; $$;
CREATE TRIGGER tr_fail_kit_quote_item BEFORE INSERT ON public.quote_items FOR EACH ROW EXECUTE FUNCTION public.fail_kit_quote_item();
