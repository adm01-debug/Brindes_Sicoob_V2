CREATE OR REPLACE FUNCTION public.redeem_coupon(p_code text, p_purchase_amount numeric DEFAULT 0, p_quote_id uuid DEFAULT NULL::uuid, p_order_id uuid DEFAULT NULL::uuid, p_source text DEFAULT 'cart'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
