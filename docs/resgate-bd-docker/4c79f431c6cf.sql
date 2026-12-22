-- Resgatado de volume Docker orfao (esquema 4c79f431c6cf); NAO e migration.
-- Itens: TRIGGER:validate_status
-- Bancos de origem (exemplos): c70ab9980d42/postgres (+0)

CREATE TRIGGER validate_status BEFORE UPDATE OF status ON public.sicoob_orders FOR EACH ROW EXECUTE FUNCTION public.validate_order_status_transition();
