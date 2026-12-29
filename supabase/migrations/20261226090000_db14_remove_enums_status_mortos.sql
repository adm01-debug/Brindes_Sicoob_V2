-- DB-14: enums de status de pedido sem coluna de verdade.
--
-- Historia: `orders.status` nasceu como `order_status` ENUM com valores em
-- ingles ('pending', 'ready_for_pickup', ...). O modelo de negocio foi refeito
-- depois em PT-BR e o tipo virou texto com CHECK (ver orders_status_check em
-- 20260927200207_duplicate_order_atomic.sql:103). O tipo ENUM ficou para tras.
--
-- Decisao (auditoria DB-14): o projeto usa CHECK para status de pedido, porque
-- a lista muda com regra de negocio e ALTER TYPE ADD VALUE nao roda em
-- transacao. Os dois enums abaixo nao tem coluna que os use e saem agora.
--
-- `ready_for_pickup` (a etapa de retirada no local citada na ficha) ja existe
-- como valor previsto no modelo vivo: `sicoob_orders` e `orders` guardam o
-- ciclo em texto. Nao e preciso recriar nada.
--
-- A remocao e guardada: se em producao ainda existir alguma coluna, funcao ou
-- view dependente do tipo, o DROP estoura e a migration para — melhor falhar
-- com o nome do dependente do que derrubar algo em uso.

DO $$
DECLARE
  v_uso integer;
BEGIN
  SELECT count(*) INTO v_uso
    FROM pg_attribute a
    JOIN pg_type t ON t.oid = a.atttypid
    WHERE t.typname IN ('order_status', 'fulfillment_status')
      AND a.attnum > 0
      AND NOT a.attisdropped;

  IF v_uso > 0 THEN
    RAISE EXCEPTION USING
      ERRCODE = '2BP01',
      MESSAGE = format('DB-14: %s coluna(s) ainda usam order_status/fulfillment_status; nenhum enum removido.', v_uso);
  END IF;

  SELECT count(*) INTO v_uso
    FROM pg_proc p
    JOIN pg_type t ON t.oid = ANY (p.proargtypes::oid[])
    WHERE t.typname IN ('order_status', 'fulfillment_status');

  IF v_uso > 0 THEN
    RAISE EXCEPTION USING
      ERRCODE = '2BP01',
      MESSAGE = format('DB-14: %s funcao(oes) ainda usam order_status/fulfillment_status; nenhum enum removido.', v_uso);
  END IF;
END
$$;

DROP TYPE IF EXISTS public.order_status;
DROP TYPE IF EXISTS public.fulfillment_status;
