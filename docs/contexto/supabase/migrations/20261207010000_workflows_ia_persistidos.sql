-- ADM-31: "Workflows IA" era um canvas 100% em memoria (useState). Recarregar a
-- pagina perdia tudo e o botao "Ativar" so trocava um badge. Aqui fica a
-- definicao persistida; a execucao fica na edge ai-workflow-runner.

CREATE TABLE IF NOT EXISTS public.ai_workflows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 200),
  description text NOT NULL DEFAULT '' CHECK (length(description) <= 2000),
  steps jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(steps) = 'array'),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'paused')),
  last_run_at timestamptz,
  last_run_status text CHECK (last_run_status IN ('success', 'error', 'partial')),
  last_run_summary jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ai_workflows_owner_idx
  ON public.ai_workflows (owner_id, updated_at DESC);

ALTER TABLE public.ai_workflows ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.ai_workflows FROM anon;

CREATE POLICY "ai_workflows_leitura_propria"
  ON public.ai_workflows FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR public.is_supervisor_or_above(auth.uid()));

CREATE POLICY "ai_workflows_escrita_propria"
  ON public.ai_workflows FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "ai_workflows_atualizacao_propria"
  ON public.ai_workflows FOR UPDATE TO authenticated
  USING (owner_id = auth.uid() OR public.is_supervisor_or_above(auth.uid()))
  WITH CHECK (owner_id = auth.uid() OR public.is_supervisor_or_above(auth.uid()));

CREATE POLICY "ai_workflows_exclusao_propria"
  ON public.ai_workflows FOR DELETE TO authenticated
  USING (owner_id = auth.uid() OR public.is_supervisor_or_above(auth.uid()));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_workflows TO authenticated;

COMMENT ON TABLE public.ai_workflows IS
'ADM-31: definicao persistida dos fluxos do canvas "Workflows IA". A execucao e feita por execute_ai_workflow().';

CREATE OR REPLACE FUNCTION public.touch_ai_workflow()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $function$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END
$function$;

DROP TRIGGER IF EXISTS ai_workflows_touch ON public.ai_workflows;
CREATE TRIGGER ai_workflows_touch
  BEFORE UPDATE ON public.ai_workflows
  FOR EACH ROW EXECUTE FUNCTION public.touch_ai_workflow();

-- Registra o resultado de uma execucao. Chamada pela edge (service_role) e
-- tambem pelo cliente quando a execucao partiu do navegador.
CREATE OR REPLACE FUNCTION public.record_ai_workflow_run(
  _workflow_id uuid,
  _status text,
  _summary jsonb DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_allowed boolean;
BEGIN
  IF _status NOT IN ('success', 'error', 'partial') THEN
    RAISE EXCEPTION 'status invalido: %', _status;
  END IF;

  SELECT (w.owner_id = auth.uid()) OR public.is_supervisor_or_above(auth.uid())
    INTO v_allowed
  FROM public.ai_workflows w
  WHERE w.id = _workflow_id;

  IF v_allowed IS NOT TRUE THEN
    RAISE EXCEPTION 'sem permissao para registrar execucao deste workflow'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.ai_workflows
     SET last_run_at = now(),
         last_run_status = _status,
         last_run_summary = _summary
   WHERE id = _workflow_id;

  RETURN jsonb_build_object('workflow_id', _workflow_id, 'status', _status);
END
$function$;

REVOKE ALL ON FUNCTION public.record_ai_workflow_run(uuid, text, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.record_ai_workflow_run(uuid, text, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.record_ai_workflow_run(uuid, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_ai_workflow_run(uuid, text, jsonb) TO service_role;

COMMENT ON FUNCTION public.record_ai_workflow_run(uuid, text, jsonb) IS
'ADM-31: grava last_run_* do workflow apos a execucao pela edge ai-workflow-runner.';
