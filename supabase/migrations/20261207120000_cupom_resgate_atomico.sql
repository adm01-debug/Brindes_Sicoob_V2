-- ADM-18: o cupom tinha `usage_count` lido mas NUNCA incrementado. Um cupom com
-- usage_limit vendia infinitas vezes. Aqui ficam o registro de resgate e a RPC
-- atomica que valida regra, incrementa uso e grava a trilha.

CREATE TABLE IF NOT EXISTS public.coupon_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id uuid NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE,
  coupon_code text NOT NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  quote_id uuid,
  order_id uuid,
  discount_amount numeric(14, 2) NOT NULL DEFAULT 0,
  purchase_amount numeric(14, 2) NOT NULL DEFAULT 0,
  source text NOT NULL DEFAULT 'cart' CHECK (source IN ('cart', 'quote', 'order', 'manual')),
  redeemed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS coupon_redemptions_coupon_idx
  ON public.coupon_redemptions (coupon_id, redeemed_at DESC);

CREATE INDEX IF NOT EXISTS coupon_redemptions_code_idx
  ON public.coupon_redemptions (coupon_code, redeemed_at DESC);

ALTER TABLE public.coupon_redemptions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.coupon_redemptions FROM anon;

CREATE POLICY "coupon_redemptions_admin_le"
  ON public.coupon_redemptions FOR SELECT TO authenticated
  USING (public.is_supervisor_or_above(auth.uid()));

CREATE POLICY "coupon_redemptions_proprio_le"
  ON public.coupon_redemptions FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- Resgate atomico: valida a janela/limite e incrementa usage_count sob lock da
-- propria linha do cupom, para duas requisicoes simultaneas nao furarem o limite.
CREATE OR REPLACE FUNCTION public.redeem_coupon(
  p_code text,
  p_purchase_amount numeric DEFAULT 0,
  p_quote_id uuid DEFAULT NULL,
  p_order_id uuid DEFAULT NULL,
  p_source text DEFAULT 'cart'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_coupon public.coupons%ROWTYPE;
  v_discount numeric(14, 2) := 0;
  v_redemption_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'nao_autenticado');
  END IF;

  SELECT * INTO v_coupon
    FROM public.coupons
   WHERE code = upper(btrim(p_code))
   FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'cupom_inexistente');
  END IF;

  IF v_coupon.is_active IS NOT TRUE THEN
    RETURN jsonb_build_object('ok', false, 'error', 'cupom_inativo');
  END IF;

  IF v_coupon.starts_at IS NOT NULL AND v_coupon.starts_at > now() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'cupom_ainda_nao_ativo');
  END IF;

  IF v_coupon.expires_at IS NOT NULL AND v_coupon.expires_at < now() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'cupom_expirado');
  END IF;

  IF v_coupon.usage_limit IS NOT NULL
     AND coalesce(v_coupon.usage_count, 0) >= v_coupon.usage_limit THEN
    RETURN jsonb_build_object('ok', false, 'error', 'limite_de_uso_atingido');
  END IF;

  IF v_coupon.min_purchase_amount IS NOT NULL
     AND coalesce(p_purchase_amount, 0) < v_coupon.min_purchase_amount THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'valor_minimo_nao_atingido',
      'min_purchase_amount', v_coupon.min_purchase_amount
    );
  END IF;

  IF v_coupon.discount_type = 'percentage' THEN
    v_discount := round(coalesce(p_purchase_amount, 0) * v_coupon.discount_value / 100.0, 2);
  ELSE
    v_discount := round(v_coupon.discount_value, 2);
  END IF;

  IF v_coupon.max_discount_amount IS NOT NULL THEN
    v_discount := least(v_discount, v_coupon.max_discount_amount);
  END IF;

  IF v_discount > coalesce(p_purchase_amount, 0) THEN
    v_discount := coalesce(p_purchase_amount, 0);
  END IF;

  UPDATE public.coupons
     SET usage_count = coalesce(usage_count, 0) + 1,
         updated_at = now()
   WHERE id = v_coupon.id;

  INSERT INTO public.coupon_redemptions (
    coupon_id, coupon_code, user_id, quote_id, order_id,
    discount_amount, purchase_amount, source
  ) VALUES (
    v_coupon.id, v_coupon.code, auth.uid(), p_quote_id, p_order_id,
    v_discount, coalesce(p_purchase_amount, 0),
    CASE WHEN p_source IN ('cart', 'quote', 'order', 'manual') THEN p_source ELSE 'cart' END
  )
  RETURNING id INTO v_redemption_id;

  RETURN jsonb_build_object(
    'ok', true,
    'coupon_id', v_coupon.id,
    'code', v_coupon.code,
    'discount_amount', v_discount,
    'redemption_id', v_redemption_id,
    'usage_count', coalesce(v_coupon.usage_count, 0) + 1,
    'usage_limit', v_coupon.usage_limit
  );
END;
$$;

REVOKE ALL ON FUNCTION public.redeem_coupon(text, numeric, uuid, uuid, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.redeem_coupon(text, numeric, uuid, uuid, text) TO authenticated;
