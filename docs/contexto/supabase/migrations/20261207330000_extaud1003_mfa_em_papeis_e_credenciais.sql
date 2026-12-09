-- 20261207330000_extaud1003_mfa_em_papeis_e_credenciais.sql
-- EXT-AUD10-03 (parte banco) — segundo fator deixa de ser só interface.
--
-- Medido em 2026-12-07: as policies de `user_roles` e `integration_credentials`
-- só checam papel (`is_admin_strict` / `is_admin`); nenhuma olha o nível de
-- garantia da sessão. Quem tem a senha do admin concede papel de admin ou troca
-- credencial técnica sem nenhum fator.
--
-- Como as policies são PERMISSIVAS (somam por OR, ver SIC-021), não existe policy
-- que restrinja isto — a trava é gatilho.
--
-- Critério idêntico ao de `_shared/mfa.ts`: só exige `aal2` de quem TEM fator
-- verificado. Sem fator cadastrado a operação continua (senão o próprio dono,
-- que ainda não confirmou o TOTP, perderia a administração do sistema).
-- Rotina/cron/service_role não têm `auth.uid()` e seguem liberados.

-- `aal` vem do claim do JWT assinado pelo GoTrue.
CREATE OR REPLACE FUNCTION public.current_aal_is_2()
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(
    NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'aal' = 'aal2',
    false
  );
$$;

COMMENT ON FUNCTION public.current_aal_is_2() IS
  'EXT-AUD10-03: true quando a sessão atual está em aal2 (segundo fator confirmado).';

CREATE OR REPLACE FUNCTION public.assert_aal2_for_privileged_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_has_factor boolean;
BEGIN
  -- Sem JWT (cron, rotina, service_role): não há sessão humana para exigir fator.
  IF auth.uid() IS NULL THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM auth.mfa_factors f
    WHERE f.user_id = auth.uid()
      AND f.status::text = 'verified'
  ) INTO v_has_factor;

  IF NOT v_has_factor THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  IF public.current_aal_is_2() THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  RAISE EXCEPTION
    'MFA obrigatorio: conceder papel ou alterar credencial tecnica exige segundo fator (aal2)'
    USING ERRCODE = '42501',
          HINT = 'Confirme o codigo TOTP na sessao antes desta operacao.';
END;
$$;

COMMENT ON FUNCTION public.assert_aal2_for_privileged_write() IS
  'EXT-AUD10-03: exige aal2 em user_roles e integration_credentials para quem tem fator verificado.';

DROP TRIGGER IF EXISTS trg_user_roles_require_aal2 ON public.user_roles;
CREATE TRIGGER trg_user_roles_require_aal2
  BEFORE INSERT OR UPDATE OR DELETE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.assert_aal2_for_privileged_write();

DROP TRIGGER IF EXISTS trg_integration_credentials_require_aal2 ON public.integration_credentials;
CREATE TRIGGER trg_integration_credentials_require_aal2
  BEFORE INSERT OR UPDATE OR DELETE ON public.integration_credentials
  FOR EACH ROW EXECUTE FUNCTION public.assert_aal2_for_privileged_write();

-- Rollback:
--   DROP TRIGGER IF EXISTS trg_user_roles_require_aal2 ON public.user_roles;
--   DROP TRIGGER IF EXISTS trg_integration_credentials_require_aal2 ON public.integration_credentials;
--   DROP FUNCTION IF EXISTS public.assert_aal2_for_privileged_write();
--   DROP FUNCTION IF EXISTS public.current_aal_is_2();
