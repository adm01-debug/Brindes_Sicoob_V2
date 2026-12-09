-- PLA-X02: `AuditEvidenceDashboard` tinha a "Matriz de Evidências" inteira
-- fixa no codigo (`const EVIDENCES = [...]` em src/pages/admin/AuditEvidenceDashboard.tsx).
-- Medido em producao (cfmzkthhgliqelozlmwu) em 07/12/2026:
--   * `rls_denial_log` existe (16 colunas) e e a fonte real da aba Timeline;
--   * nao existe nenhuma tabela de evidencias de auditoria;
--   * trechos como "unit_price numeric(14,4)" e "callAiWithFallback" eram texto
--     inventado no componente, nao vinham do banco.
-- Consequencia: auditoria podia "validar" achados que ninguem conferiu. A tela
-- agora le a tabela abaixo; as evidencias viram dado, com quem revisou e quando.

CREATE TABLE IF NOT EXISTS public.audit_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  feature text NOT NULL,
  category text NOT NULL,
  evidence_path text NOT NULL,
  evidence_snippet text NOT NULL,
  acceptance_criterion text NOT NULL,
  priority text NOT NULL DEFAULT 'P2',
  status text NOT NULL DEFAULT 'pendente',
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT audit_evidence_status_check
    CHECK (status IN ('validado', 'pendente', 'descartado')),
  CONSTRAINT audit_evidence_priority_check
    CHECK (priority IN ('P0', 'P1', 'P2', 'P3'))
);

-- Status "validado" so existe com revisao registrada: sem isso o painel voltaria
-- a exibir achado sem responsavel, que e o defeito que esta migration corrige.
ALTER TABLE public.audit_evidence DROP CONSTRAINT IF EXISTS audit_evidence_reviewed_check;
ALTER TABLE public.audit_evidence ADD CONSTRAINT audit_evidence_reviewed_check
  CHECK (status <> 'validado' OR (reviewed_at IS NOT NULL));

CREATE INDEX IF NOT EXISTS idx_audit_evidence_status_priority
  ON public.audit_evidence (status, priority);

GRANT SELECT ON public.audit_evidence TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.audit_evidence TO authenticated;
GRANT ALL ON public.audit_evidence TO service_role;

ALTER TABLE public.audit_evidence ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "audit_evidence_read_authenticated" ON public.audit_evidence;
CREATE POLICY "audit_evidence_read_authenticated"
  ON public.audit_evidence FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "audit_evidence_write_admin" ON public.audit_evidence;
CREATE POLICY "audit_evidence_write_admin"
  ON public.audit_evidence FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.touch_audit_evidence_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $function$
BEGIN
  NEW.updated_at := now();
  IF NEW.status = 'validado' AND NEW.reviewed_at IS NULL THEN
    NEW.reviewed_at := now();
    NEW.reviewed_by := auth.uid();
  END IF;
  RETURN NEW;
END
$function$;

DROP TRIGGER IF EXISTS trg_audit_evidence_updated_at ON public.audit_evidence;
CREATE TRIGGER trg_audit_evidence_updated_at
  BEFORE INSERT OR UPDATE ON public.audit_evidence
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_audit_evidence_updated_at();

COMMENT ON TABLE public.audit_evidence IS
'PLA-X02: matriz de evidencias tecnicas exibida em /admin/auditoria/evidencias. Cada linha aponta arquivo real do repo e criterio de aceite verificavel.';

-- Seed das evidencias que ja estavam na tela. As tres primeiras apontam objetos
-- que existem no repo; ficam como `pendente` porque ninguem as revisou neste
-- banco (status `validado` exige `reviewed_at`).
INSERT INTO public.audit_evidence
  (feature, category, evidence_path, evidence_snippet, acceptance_criterion, priority, status, notes)
VALUES
  (
    'Isolamento multi-tenant (RLS)',
    'Seguranca',
    'supabase/migrations/20260502174252_a88e3c13-46b8-4ce4-b1b8-c8500d390f3d.sql',
    'policy RLS por organizacao nas tabelas de cotacao (org_members_view_*)',
    'Zero acesso cross-org em testes anon/unauthorized',
    'P0', 'pendente',
    'O caminho citado no painel (20250103_02_rls_organizations.sql) nao existe no repo; apontado para o arquivo real que declara as policies.'
  ),
  (
    'Precisao financeira com 4 casas decimais',
    'Integridade',
    'supabase/migrations/20260502174252_a88e3c13-46b8-4ce4-b1b8-c8500d390f3d.sql',
    'unit_price numeric(14,4)',
    'Calculos batem com 4 decimais em orcamentos acima de 1 milhao',
    'P0', 'pendente',
    'Achado original do painel; aguarda revisao no ambiente atual.'
  ),
  (
    'Fallback de IA (redundancia entre provedores)',
    'Resiliencia',
    'supabase/functions/_shared/ai-usage.ts',
    'export async function callAiWithFallback(...)',
    'Troca automatica de provedor em menos de 5s apos erro 5xx',
    'P1', 'pendente',
    'Achado original do painel; aguarda revisao no ambiente atual.'
  ),
  (
    'Trilha de auditoria imutavel em ledger externo',
    'Infraestrutura',
    'roadmap/ledger-integration',
    'Registro em ledger externo (hash SHA256 do log assinado) para imutabilidade total.',
    'Hash SHA256 do log assinado e publicado em rede externa',
    'P3', 'pendente',
    'Nao implementado; permanece no roadmap.'
  )
ON CONFLICT DO NOTHING;
