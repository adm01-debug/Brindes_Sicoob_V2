-- E404: consolida validações de orçamento no servidor.
--
-- Correções na mesma migration:
--   1. `validate_quote_real_discount` (EXT-AUD10-01) usava
--      `RAISE EXCEPTION 'Desconto real (%.2f%%) ...'` sem `format()` — o texto
--      chegava ao erro literal `20.00.2f%` em vez do percentual.
--   2. A alçada do desconto real só olhava os status pending, sent e approved.
--      O fluxo da Singular (approved_singular, SIC-054) e a conversão em pedido
--      (converted) não validavam o desconto acima do teto do vendedor. A entrada
--      em pending_singular_approval segue a mesma lista da alçada do PA (PLA-T056).
--  3. A gravação direta (fora das RPCs de governança) não pode mudar desconto,
--     nem status, de orçamento já enviado; e a conferência e o consumo da verba
--     do PA travam a verba do mês (EXCLUSIVE), para que duas gravações
--     simultâneas não gastem o mesmo saldo.
-- O comportamento do desconto em reais (EXT-AUD10-01), do padrão de 5% e da
-- aprovação vigente por approved_quote_row_version continua idêntico.
-- quote_respects_pa_alcada não muda de régua; pa_verba_estado_para_orcamento
-- mantém a mesma assinatura de três argumentos e ganha p_travar_verba com
-- padrão false (a trava só acontece quando o chamador pede).
--
-- Desfazer: supabase/volta/20270101090000_e404_consolida_validacoes_orcamento.volta.sql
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

  -- E404: a gravação direta (fora das RPCs de governança, que cercam a escrita
  -- com app.quote_governance_write=true) não pode alterar desconto ou status de
  -- orçamento enviado. As alçadas e a aprovação vigente continuam sendo
  -- conferidas abaixo para qualquer ator.
  IF TG_OP = 'UPDATE'
     AND current_setting('app.quote_governance_write', true) IS DISTINCT FROM 'true'
     AND COALESCE(current_setting('role', true), current_user) NOT IN ('postgres', 'supabase_admin', 'supabase_storage_admin', 'service_role')
     AND auth.uid() IS NOT NULL THEN
    IF OLD.status::text NOT IN ('draft', 'revision')
       AND (NEW.discount_percent IS DISTINCT FROM OLD.discount_percent
            OR NEW.discount_amount IS DISTINCT FROM OLD.discount_amount
            OR NEW.negotiation_markup_percent IS DISTINCT FROM OLD.negotiation_markup_percent) THEN
      RAISE EXCEPTION USING
        ERRCODE = '42501',
        MESSAGE = 'Os descontos de um orçamento já enviado não podem ser alterados por gravação direta.';
    END IF;
    IF OLD.status::text NOT IN ('draft', 'revision', 'rejected', 'rejected_singular', 'expired')
       AND NEW.status IS DISTINCT FROM OLD.status THEN
      RAISE EXCEPTION USING
        ERRCODE = '42501',
        MESSAGE = 'A mudança de status deste orçamento exige as funções próprias do fluxo.';
    END IF;
  END IF;
  -- E404: valor negativo não é desconto, é dado inválido; o navegador já recusa
  -- (`validateQuoteTotals`), e aqui a mesma regra vale para qualquer chamador.
  IF NEW.subtotal < 0 OR NEW.discount_amount < 0 OR v_apparent_pct < 0
     OR COALESCE(NEW.total, 0) < 0 OR COALESCE(NEW.negotiation_markup_percent, 0) < 0 THEN
    RAISE EXCEPTION USING
      ERRCODE = 'check_violation',
      MESSAGE = 'Preço, quantidade ou desconto não podem ser negativos.';
  END IF;

  -- Rascunhos podem conter uma proposta acima da alçada para que o vendedor
  -- consiga corrigir uma recusa. A regra é exigida quando o orçamento avança
  -- ou é decidido — inclusive no fluxo da Singular e na conversão em pedido.
  IF current_setting('app.quote_discount_approval_commit', true) IS DISTINCT FROM 'true'
     AND NEW.status IN ('pending', 'sent', 'approved', 'pending_singular_approval', 'approved_singular', 'converted')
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
        RAISE EXCEPTION USING
          ERRCODE = 'check_violation',
          MESSAGE = format(
            'Desconto real (%s%%) excede o limite do vendedor e não possui aprovação vigente.',
            to_char(v_real_pct, 'FM9990.00')
          );
        END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

COMMENT ON FUNCTION public.validate_quote_real_discount() IS
  'EXT-AUD10-01 + E404: alçada considera desconto em reais, aplica o padrão de 5% ao vendedor sem linha e vale também no fluxo da Singular e na conversão em pedido.';

REVOKE ALL ON FUNCTION public.validate_quote_real_discount() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.validate_quote_real_discount() TO service_role;
