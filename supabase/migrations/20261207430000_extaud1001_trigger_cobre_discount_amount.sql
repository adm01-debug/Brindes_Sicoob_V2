-- Republicacao de 20261207290000_extaud1001_alcada_de_desconto_com_reais_e_padrao.sql.
-- O trigger em producao nao observa UPDATE OF discount_amount; a migration original so redefinia a funcao. Passa a recriar o
-- trigger incluindo a coluna, fechando o furo do desconto em reais (preflight de 09/12/2026).
-- Migration mesclada e imutavel: a original sai da allowlist e esta versao entra no mesmo lugar.

-- EXT-AUD10-01 — alçada de desconto furada por desconto em reais e por vendedor sem linha.
--
-- Medido em produção (2026-12-07): `seller_discount_limits` tem 0 linhas e
-- `validate_quote_real_discount()` (20260927171216) só olha `discount_percent`.
--
-- Dois furos reais:
--   1. `v_final := v_presented * (1 - v_apparent_pct / 100)` ignora
--      `discount_amount`. Desconto de R$ 300 num orçamento de R$ 1.000 com
--      `discount_percent = 0` dava `real_discount_percent = 0` e passava sem
--      aprovação, apesar do teto do vendedor.
--   2. `IF v_max_allowed IS NOT NULL` — vendedor sem linha em
--      `seller_discount_limits` ficava sem teto nenhum, embora a tela
--      SellerDiscountLimitsAdminPage.tsx:36 (`DEFAULT_LIMIT = 5`) anuncie que
--      ele herda o padrão global de 5%.
--
-- Correção: o desconto efetivo é o maior entre o valor em reais e o percentual
-- aplicado sobre o subtotal apresentado (cobre registro legado que só gravou o
-- percentual), e a ausência de linha passa a valer o mesmo padrão de 5% que a
-- tela promete. O resto da função — escape de admin, aprovação vigente por
-- `approved_quote_row_version` e rascunho livre — fica idêntico.
--
-- Risco medido antes de aplicar: `quotes` = 0 linhas em produção, então nenhum
-- orçamento existente muda de veredito.

CREATE OR REPLACE FUNCTION public.validate_quote_real_discount()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  -- Mesmo valor de DEFAULT_LIMIT em src/pages/admin/SellerDiscountLimitsAdminPage.tsx.
  c_default_limit constant numeric := 5;
  v_markup numeric := COALESCE(NEW.negotiation_markup_percent, 0);
  v_apparent_pct numeric := COALESCE(NEW.discount_percent, 0);
  v_presented numeric := COALESCE(NEW.subtotal, 0);
  v_discount numeric;
  v_real_sub numeric;
  v_final numeric;
  v_real_pct numeric;
  v_max_allowed numeric;
  v_is_admin boolean;
BEGIN
  v_real_sub := CASE WHEN v_markup > 0
    THEN v_presented / (1 + v_markup / 100)
    ELSE v_presented
  END;
  -- EXT-AUD10-01: desconto em reais também consome alçada.
  v_discount := GREATEST(
    COALESCE(NEW.discount_amount, 0),
    ROUND(v_presented * v_apparent_pct / 100, 2)
  );
  v_final := v_presented - v_discount;
  v_real_pct := CASE WHEN v_real_sub > 0
    THEN ROUND(((v_real_sub - v_final) / v_real_sub) * 100, 2)
    ELSE 0
  END;

  NEW.real_subtotal := ROUND(v_real_sub, 2);
  NEW.real_discount_percent := v_real_pct;

  -- Rascunhos podem conter uma proposta acima da alçada para que o vendedor
  -- consiga corrigir uma recusa. A regra é exigida quando o orçamento avança.
  IF current_setting('app.quote_discount_approval_commit', true) IS DISTINCT FROM 'true'
     AND NEW.status IN ('pending', 'sent', 'approved')
     AND NEW.seller_id IS NOT NULL
     AND v_real_pct > 0 THEN
    SELECT EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = NEW.seller_id AND role = 'admin'
    ) INTO v_is_admin;

    IF NOT v_is_admin THEN
      SELECT max_discount_percent INTO v_max_allowed
      FROM public.seller_discount_limits
      WHERE user_id = NEW.seller_id;

      -- EXT-AUD10-01: sem linha, o vendedor herda o padrão global (a tela diz 5%).
      v_max_allowed := COALESCE(v_max_allowed, c_default_limit);

      IF v_real_pct > v_max_allowed
         AND NOT EXISTS (
           SELECT 1
           FROM public.discount_approval_requests dar
           WHERE dar.quote_id = NEW.id
             AND dar.status = 'approved'
             AND dar.requested_real_discount_percent = v_real_pct
             AND TG_OP = 'UPDATE'
             AND dar.approved_quote_row_version = OLD.row_version
         ) THEN
        RAISE EXCEPTION
          'Desconto real (%.2f%%) excede o limite do vendedor e não possui aprovação vigente.',
          v_real_pct
          USING ERRCODE = 'check_violation';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

COMMENT ON FUNCTION public.validate_quote_real_discount() IS
  'EXT-AUD10-01: alçada considera desconto em reais e aplica o padrão de 5% ao vendedor sem linha em seller_discount_limits.';

-- O trigger vivo dispara em UPDATE OF subtotal, discount_percent, negotiation_markup_percent, status; um UPDATE que mude
-- so discount_amount (o desconto em reais) num orcamento ja enviado nao passava pela alcada. Recria incluindo a coluna.
DROP TRIGGER IF EXISTS trg_validate_quote_real_discount ON public.quotes;
CREATE TRIGGER trg_validate_quote_real_discount
  BEFORE INSERT OR UPDATE OF subtotal, discount_percent, discount_amount, negotiation_markup_percent, status ON public.quotes
  FOR EACH ROW EXECUTE FUNCTION public.validate_quote_real_discount();

-- Rollback:
--   git show 20260927171216_quote_approval_security_hardening.sql
--   e reaplicar a versão da função que só usava discount_percent,
--   voltando a `IF v_max_allowed IS NOT NULL`.
