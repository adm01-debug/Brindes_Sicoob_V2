-- Resgatado de volume Docker orfao (esquema f356e2ca4878); NAO e migration.
-- Itens: TRIGGER:webhook_dispatch_orders, TRIGGER:webhook_dispatch_kit_shares, TRIGGER:webhook_dispatch_discounts
-- Bancos de origem (exemplos): 29427468dff5/postgres, fc84fff331fb/postgres, 0704fc91b1ae/postgres, 65649a28459c/postgres (+0)

CREATE TRIGGER webhook_dispatch_discounts AFTER INSERT OR UPDATE ON public.discount_approval_requests FOR EACH ROW EXECUTE FUNCTION public.dispatch_quote_webhook_event();
CREATE TRIGGER webhook_dispatch_kit_shares AFTER INSERT OR UPDATE ON public.kit_share_tokens FOR EACH ROW EXECUTE FUNCTION public.dispatch_quote_webhook_event();
CREATE TRIGGER webhook_dispatch_orders AFTER INSERT OR UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.dispatch_quote_webhook_event();
