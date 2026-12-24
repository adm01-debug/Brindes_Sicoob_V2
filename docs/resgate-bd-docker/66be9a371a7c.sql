-- Resgatado de volume Docker orfao (esquema 66be9a371a7c); NAO e migration.
-- Itens: FUNCTION:generate_quote_number_for_qa
-- Bancos de origem (exemplos): c3759b03acc7/postgres, 13ac9941994f/postgres, fef8e36e6a0c/postgres, 69bee9f59771/postgres, 50904d66d6aa/postgres (+3)

CREATE FUNCTION public.generate_quote_number_for_qa() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
      BEGIN
        IF NEW.quote_number IS NULL OR NEW.quote_number = '' THEN
          NEW.quote_number := 'QA-' || left(NEW.id::text, 8);
        END IF;
        RETURN NEW;
      END
      $$;
CREATE TRIGGER set_quote_number BEFORE INSERT ON public.quotes FOR EACH ROW EXECUTE FUNCTION public.generate_quote_number_for_qa();
