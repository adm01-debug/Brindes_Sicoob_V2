-- ADM-18: `coupons.usage_count` existia desde a criacao da tabela, mas nada
-- nunca o incrementava e nao havia registro de quem usou qual cupom. A tela
-- administrativa mostrava a barra de consumo e uma aba "Historico" vazia.
--
-- A contagem passa a ser escrita pelo servidor, numa unica chamada atomica,
-- porque um cliente que pudesse incrementar `usage_count` direto poderia
-- estourar o limite de uso de um cupom sem nunca aplicar o desconto.

CREATE TABLE IF NOT EXISTS public.coupon_redemptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    coupon_id UUID NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    order_id UUID,
    code TEXT NOT NULL,
    discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
    reference TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.coupon_redemptions IS
  'Uma linha por uso efetivo de cupom. Fonte do historico da aba ADM-18 e do usage_count.';

CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_coupon_created
  ON public.coupon_redemptions (coupon_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_user_created
  ON public.coupon_redemptions (user_id, created_at DESC);

ALTER TABLE public.coupon_redemptions ENABLE ROW LEVEL SECURITY;

-- Leitura: o administrador ve tudo; o usuario ve apenas os proprios usos.
-- Nao ha policy de INSERT/UPDATE/DELETE: so a funcao SECURITY DEFINER escreve.
DROP POLICY IF EXISTS "Admins can read coupon redemptions" ON public.coupon_redemptions;
CREATE POLICY "Admins can read coupon redemptions" ON public.coupon_redemptions
    FOR SELECT TO authenticated
    USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Users can read own coupon redemptions" ON public.coupon_redemptions;
CREATE POLICY "Users can read own coupon redemptions" ON public.coupon_redemptions
    FOR SELECT TO authenticated
    USING (user_id = auth.uid());

GRANT SELECT ON public.coupon_redemptions TO authenticated;
GRANT ALL ON public.coupon_redemptions TO service_role;

-- Resgate atomico: valida janela, atividade e limite, grava o uso e incrementa
-- o contador na mesma transacao. Devolve o desconto calculado para o cliente nao
-- precisar (nem poder) inventar o valor.
CREATE OR REPLACE FUNCTION public.redeem_coupon(
    p_code TEXT,
    p_subtotal NUMERIC,
    p_order_id UUID DEFAULT NULL,
    p_reference TEXT DEFAULT NULL
)
RETURNS TABLE (redemption_id UUID, discount_amount NUMERIC, code TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
    v_actor UUID := auth.uid();
    v_coupon public.coupons%ROWTYPE;
    v_discount NUMERIC(12,2) := 0;
    v_desconto_bruto NUMERIC(12,2) := 0;
    v_redeemed INT;
    v_id UUID;
BEGIN
    IF v_actor IS NULL THEN
        RAISE EXCEPTION 'coupon_not_authenticated' USING ERRCODE = '42501';
    END IF;
    IF p_subtotal IS NULL OR p_subtotal <= 0 THEN
        RAISE EXCEPTION 'coupon_invalid_subtotal' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_coupon
    FROM public.coupons c
    WHERE c.code = upper(btrim(p_code))
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'coupon_not_found' USING ERRCODE = 'P0002';
    END IF;
    IF NOT v_coupon.is_active THEN
        RAISE EXCEPTION 'coupon_inactive' USING ERRCODE = 'P0001';
    END IF;
    IF v_coupon.starts_at IS NOT NULL AND v_coupon.starts_at > now() THEN
        RAISE EXCEPTION 'coupon_not_started' USING ERRCODE = 'P0001';
    END IF;
    IF v_coupon.expires_at IS NOT NULL AND v_coupon.expires_at < now() THEN
        RAISE EXCEPTION 'coupon_expired' USING ERRCODE = 'P0001';
    END IF;
    IF v_coupon.min_purchase_amount IS NOT NULL AND p_subtotal < v_coupon.min_purchase_amount THEN
        RAISE EXCEPTION 'coupon_min_purchase_not_met' USING ERRCODE = 'P0001';
    END IF;

    -- O FOR UPDATE acima serializa resgates concorrentes do mesmo cupom, entao
    -- o limite nao pode ser furado entre a checagem e o incremento.
    IF v_coupon.usage_limit IS NOT NULL THEN
        SELECT count(*) INTO v_redeemed FROM public.coupon_redemptions r WHERE r.coupon_id = v_coupon.id;
        IF v_redeemed >= v_coupon.usage_limit THEN
            RAISE EXCEPTION 'coupon_usage_limit_reached' USING ERRCODE = 'P0001';
        END IF;
    END IF;

    IF v_coupon.discount_type = 'percentage' THEN
        v_desconto_bruto := round(p_subtotal * v_coupon.discount_value / 100.0, 2);
    ELSE
        v_desconto_bruto := v_coupon.discount_value;
    END IF;

    IF v_coupon.max_discount_amount IS NOT NULL THEN
        v_desconto_bruto := least(v_desconto_bruto, v_coupon.max_discount_amount);
    END IF;

    -- Desconto nunca passa do proprio subtotal.
    v_discount := greatest(least(v_desconto_bruto, p_subtotal), 0);

    INSERT INTO public.coupon_redemptions (coupon_id, user_id, order_id, code, discount_amount, reference)
    VALUES (v_coupon.id, v_actor, p_order_id, v_coupon.code, v_discount, p_reference)
    RETURNING id INTO v_id;

    UPDATE public.coupons c
       SET usage_count = coalesce(c.usage_count, 0) + 1
     WHERE c.id = v_coupon.id;

    RETURN QUERY SELECT v_id, v_discount, v_coupon.code;
END;
$function$;

REVOKE ALL ON FUNCTION public.redeem_coupon(TEXT, NUMERIC, UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redeem_coupon(TEXT, NUMERIC, UUID, TEXT) TO authenticated;

-- Reconciliacao: se algum ambiente ja tiver usage_count sem historico, o
-- contador passa a refletir as redemptions reais a partir daqui.
UPDATE public.coupons c
   SET usage_count = (
       SELECT count(*) FROM public.coupon_redemptions r WHERE r.coupon_id = c.id
   )
 WHERE c.usage_count IS DISTINCT FROM (
       SELECT count(*) FROM public.coupon_redemptions r WHERE r.coupon_id = c.id
   );
