-- DB-16: a tabela de politicas de aprovacao nasceu vazia em producao.
--
-- Medido em 18/12/2026: `sicoob_approval_policies` com 0 linhas e duas Singulares
-- sem politica propia. O sistema nao quebra — `get_sicoob_order_approval_policy`
-- cai no padrao tecnico (`BASELINE_POLICY`: forbidSelfApproval=true,
-- requireActiveMembership=true) — mas esse padrao nao esta registrado em lugar
-- nenhum consultavel: quem abre a tela de politica nao ve versao vigente e nao
-- consegue auditar quando a regra mudou.
--
-- Esta migration cria UMA versao global (`cooperative_id IS NULL`) identificada
-- como o mesmo padrao tecnico que o resolvedor ja aplica. Os valores sao
-- identicos aos defaults da coluna, entao o comportamento efetivo nao muda; o
-- que muda e que a regra passa a ter registro, autor e data.
--
-- Idempotente: so insere se nao existir nenhuma versao global 'baseline-tecnica-v1'.

INSERT INTO public.sicoob_approval_policies (
  cooperative_id,
  version,
  effective_from,
  is_active,
  forbid_self_approval,
  require_active_membership
)
SELECT
  NULL,
  'baseline-tecnica-v1',
  now(),
  true,
  true,
  true
WHERE NOT EXISTS (
  SELECT 1
  FROM public.sicoob_approval_policies AS policy
  WHERE policy.cooperative_id IS NULL
    AND policy.version = 'baseline-tecnica-v1'
);
