-- Resgatado de volume Docker orfao (esquema 1b0af37ae6b4); NAO e migration.
-- Itens: TRIGGER:quote_discount_guard, FUNCTION:validate_discount_before_pending, FUNCTION:bump_quote_row_version
-- Bancos de origem (exemplos): eee7846d8b96/postgres, b18f81756b05/postgres, ae53046594c6/postgres (+0)

CREATE FUNCTION public.bump_quote_row_version() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN NEW.row_version := OLD.row_version + 1; RETURN NEW; END;
$$;
CREATE FUNCTION public.validate_discount_before_pending() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF NEW.status IN ('draft', 'pending') AND COALESCE(NEW.real_discount_percent, 0) > 10
     AND NOT EXISTS (
       SELECT 1 FROM public.discount_approval_requests
       WHERE quote_id = NEW.id AND status = 'approved'
     ) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'aprovação ainda não confirmada';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER quote_discount_guard BEFORE UPDATE OF status ON public.quotes FOR EACH ROW EXECUTE FUNCTION public.validate_discount_before_pending();
CREATE TRIGGER quote_row_version BEFORE UPDATE ON public.quotes FOR EACH ROW EXECUTE FUNCTION public.bump_quote_row_version();
