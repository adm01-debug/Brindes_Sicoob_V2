-- DB-31: o papel Dev so muda com confirmacao dupla (senha + OTP).
-- Antes, a tela de usuarios fazia UPDATE direto em `user_roles` e qualquer sessao de
-- supervisor virava Dev. A edge `manage-users` consome o token do `step-up-verify` e
-- grava com service role, que passa pelo carimbo `app.step_up_token` abaixo.

ALTER TABLE public.user_roles ADD COLUMN IF NOT EXISTS dev_step_up_at TIMESTAMPTZ;

CREATE OR REPLACE FUNCTION public.user_roles_exige_step_up_para_dev()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _novo TEXT := lower(coalesce(NEW.role::text, ''));
  _antigo TEXT := lower(coalesce(OLD.role::text, ''));
  _carimbo TEXT;
BEGIN
  IF _novo <> 'dev' AND _antigo <> 'dev' THEN
    RETURN NEW;
  END IF;

  IF current_setting('role', true) = 'service_role' THEN
    RETURN NEW;
  END IF;

  _carimbo := current_setting('app.step_up_token', true);
  IF _carimbo IS NULL OR length(_carimbo) < 32 THEN
    RAISE EXCEPTION 'O papel Dev so pode ser alterado em fluxo dedicado com confirmacao dupla'
      USING ERRCODE = '42501';
  END IF;

  IF NOT public.consume_step_up_token(
    _carimbo,
    CASE WHEN _novo = 'dev' THEN 'promote_dev'::public.step_up_action ELSE 'demote_dev'::public.step_up_action END,
    NEW.user_id::text
  ) THEN
    RAISE EXCEPTION 'Confirmacao dupla invalida ou expirada'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_user_roles_exige_step_up_para_dev ON public.user_roles;
CREATE TRIGGER trg_user_roles_exige_step_up_para_dev
  BEFORE INSERT OR UPDATE OF role ON public.user_roles
  FOR EACH ROW
  EXECUTE FUNCTION public.user_roles_exige_step_up_para_dev();
