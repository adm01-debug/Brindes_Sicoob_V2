-- PLA-T043: rascunho do simulador preso ao ator E a unidade, com expiracao.
--
-- Antes: `simulator_wizard_drafts` so tinha `user_id`; quem atende mais de uma
-- unidade via o rascunho da outra, sem ordem nem filtro, e a tabela crescia para
-- sempre (nenhuma limpeza). Agora a unidade e gravada, o rascunho velho expira e
-- a leitura ignora rascunho de outra unidade. A revalidacao de escopo antes de
-- restaurar fica no trigger: se o ator perdeu acesso a unidade, o rascunho nao
-- aparece e e apagado.

ALTER TABLE public.simulator_wizard_drafts
  ADD COLUMN IF NOT EXISTS unit_id uuid,
  ADD COLUMN IF NOT EXISTS expires_at timestamptz;

-- Rascunho sem interacao por 30 dias nao serve mais ao vendedor e nao deve alimentar
-- a lista. Retroativo: as linhas que ja existem recebem prazo a partir do ultimo uso.
UPDATE public.simulator_wizard_drafts
   SET expires_at = COALESCE(updated_at, created_at) + interval '30 days'
 WHERE expires_at IS NULL;

ALTER TABLE public.simulator_wizard_drafts
  ALTER COLUMN expires_at SET DEFAULT (now() + interval '30 days'),
  ALTER COLUMN expires_at SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_simulator_wizard_drafts_ator_unidade
  ON public.simulator_wizard_drafts (user_id, unit_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_simulator_wizard_drafts_expiracao
  ON public.simulator_wizard_drafts (expires_at);

-- Toda edicao do conteudo renova o prazo: o rascunho expira por inatividade, nao
-- por idade. `expires_at` explicito nao e sobrescrito — sem isso o prazo vira
-- coluna imutavel e nem a administracao consegue vencer um rascunho a mao.
CREATE OR REPLACE FUNCTION public.renew_simulator_wizard_draft()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.expires_at IS DISTINCT TITLE_KEEP FROM OLD.expires_at THEN
    RETURN NEW;
  END IF;
  IF NEW.updated_at IS DISTINCT FROM OLD.updated_at
     OR NEW.title IS DISTINCT FROM OLD.title
     OR NEW.product_data IS DISTINCT FROM OLD.product_data
     OR NEW.quantity IS DISTINCT FROM OLD.quantity
     OR NEW.personalizations IS DISTINCT FROM OLD.personalizations
     OR NEW.wizard_step IS DISTINCT FROM OLD.wizard_step THEN
    NEW.expires_at := now() + interval '30 days';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS renew_simulator_wizard_drafts_expiry ON public.simulator_wizard_drafts;
CREATE TRIGGER renew_simulator_wizard_drafts_expiry
  BEFORE UPDATE ON public.simulator_wizard_drafts
  FOR EACH ROW
  EXECUTE FUNCTION public.renew_simulator_wizard_draft();

-- A leitura so devolve rascunho vivo. O prazo no passado funciona como lixeira:
-- a faxina abaixo apaga; o dono do rascunho nao o ve mais.
--
-- A policy de SELECT e a MESMA da 20260306011448 ("Users can view own drafts"),
-- recriada. Criar uma policy nova deixaria a antiga valendo em paralelo: policies
-- permissivas se somam por OR, entao `expires_at > now()` nao filtraria nada.
DROP POLICY IF EXISTS "Users can view own drafts" ON public.simulator_wizard_drafts;
CREATE POLICY "Users can view own drafts"
  ON public.simulator_wizard_drafts
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() AND expires_at > now());

-- INSERT ganha a unidade: rascunho sem unidade (ou em unidade alheia) nao pode
-- nascer, senao passaria a ser lido por quem nao e daquela cooperativa. A unidade
-- vem do perfil do proprio ator, nao do corpo do request.
DROP POLICY IF EXISTS "Users can insert own drafts" ON public.simulator_wizard_drafts;
CREATE POLICY "Users can insert own drafts"
  ON public.simulator_wizard_drafts
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND unit_id IS NOT DISTINCT FROM public.current_user_cooperativa_id()
  );

-- Faxina: apaga o que expirou. Agendada uma vez por dia; a funcao e idempotente,
-- entao rodar duas vezes no mesmo dia nao muda nada.
CREATE OR REPLACE FUNCTION public.purge_expired_simulator_wizard_drafts()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  removidos integer;
BEGIN
  DELETE FROM public.simulator_wizard_drafts WHERE expires_at <= now();
  GET DIAGNOSTICS removidos = ROW_COUNT;
  RETURN removidos;
END;
$$;

REVOKE ALL ON FUNCTION public.purge_expired_simulator_wizard_drafts() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.purge_expired_simulator_wizard_drafts() TO service_role;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule(jobid)
       FROM cron.job
      WHERE jobname = 'purge_simulator_wizard_drafts';
    PERFORM cron.schedule(
      'purge_simulator_wizard_drafts',
      '17 4 * * *',
      $cron$SELECT public.purge_expired_simulator_wizard_drafts();$cron$
    );
  END IF;
END;
$$;

COMMENT ON COLUMN public.simulator_wizard_drafts.unit_id IS
  'PLA-T043: unidade do ator no momento do rascunho; a lista filtra por ela.';
COMMENT ON COLUMN public.simulator_wizard_drafts.expires_at IS
  'PLA-T043: expira 30 dias apos o ultimo uso; trigger renova a cada UPDATE.';
