-- redeem_coupon: tira o EXECUTE herdado de PUBLIC.
--
-- A migration 20261207120000 fez `REVOKE ... FROM anon`, mas o EXECUTE de uma
-- função nasce concedido a PUBLIC, e anon herda de PUBLIC: no banco ao vivo
-- `has_function_privilege('anon', 'redeem_coupon(...)', 'execute')` é true
-- (proacl = =X/postgres,postgres,authenticated,service_role). O corpo recusa
-- quem não tem sessão (`auth.uid() IS NULL` -> nao_autenticado), então não há
-- brecha de dado; isto só fecha a porta de entrada (defesa em profundidade) e
-- tira a RPC da lista de SECURITY DEFINER chamáveis sem login.
-- Quem usa continua igual: o carrinho chama como authenticated.

REVOKE ALL ON FUNCTION public.redeem_coupon(text, numeric, uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redeem_coupon(text, numeric, uuid, uuid, text) TO authenticated, service_role;
