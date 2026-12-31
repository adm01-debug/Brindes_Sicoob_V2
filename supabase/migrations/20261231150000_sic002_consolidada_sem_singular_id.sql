-- SIC-002 - visao consolidada da Central contra o schema REAL do banco.
--
-- Esta migration substitui a leitura da 20261222210000 (ja na main e ja
-- mergeada), que procura `cooperativas.singular_id`. Essa coluna NAO existe:
-- medido na producao em 31/12/2026, `cooperativas` tem
-- (id, nome, codigo, cnpj, central_id, sicoob_tema_id, cidade, uf, ...).
-- Aplicar a 20261222210000 como esta quebra com
-- "column s.singular_id does not exist".
--
-- A hierarquia real e: `sicoob_centrais` -> `cooperativas` (guarda o
-- `central_id` e e a propria Singular) -> `postos_atendimento`. E a mesma
-- leitura da view `v_sicoob_hierarchy`, que a producao ja usa.
--
-- O corpo abaixo e idempotente (CREATE OR REPLACE / ADD COLUMN IF NOT
-- EXISTS), entao pode rodar tanto num banco que ja recebeu a 20261222210000
-- quanto num banco novo. Entra como migration NOVA porque editar migration
-- ja mergeada gera drift entre o arquivo e o schema real.
-- SIC-002 — Papel e escopo da Central (visão consolidada das Singulares).
--
-- Achado: o modelo hierárquico Sicoob já existia pela metade. `sicoob_centrais`
-- (20260517124846) e `cooperativas.central_id` estavam prontos, e havia
-- helper de escopo para PA, Singular e Cooperativa
-- (`get_user_pa_id`, `get_user_singular_id`, `get_user_cooperative_id`).
-- Não havia NADA para a Central: nenhuma coluna de vínculo, nenhum helper,
-- nenhuma leitura autorizada. Resultado: "a Central não acompanha as compras
-- das suas Singulares; qualquer visão regional depende de um admin da Promo".
--
-- Aqui fecha o vínculo do jeito que os outros escopos já fazem
-- (`profiles.singular_id` → `profiles.central_id`), cria o helper de escopo e a
-- RPC de leitura agregada. A autorização vem do vínculo, nunca do cliente: a
-- RPC é SECURITY DEFINER e resolve a Central por auth.uid().

-- 1) Vínculo do usuário com a Central, no mesmo lugar dos outros escopos.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS central_id uuid REFERENCES public.sicoob_centrais(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_profiles_central_id
  ON public.profiles (central_id) WHERE central_id IS NOT NULL;

-- 2) Helper de escopo, no mesmo contrato de get_user_singular_id.
CREATE OR REPLACE FUNCTION public.get_user_central_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT central_id FROM public.profiles
   WHERE (user_id = auth.uid() OR id = auth.uid()) AND central_id IS NOT NULL
   LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_user_central_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_user_central_id() TO authenticated;

COMMENT ON FUNCTION public.get_user_central_id() IS
  'SIC-002: Central do usuário logado, resolvida pelo vínculo em profiles.central_id.';

-- 3) Quem pode administrar o vínculo: admin/dev da Promo.
CREATE OR REPLACE FUNCTION public.vincular_usuario_central(_user_id uuid, _central_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'operacao exige usuario autenticado' USING ERRCODE = '28000';
  END IF;

  IF NOT (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'dev'::app_role)) THEN
    RAISE EXCEPTION 'somente administrador pode vincular Central' USING ERRCODE = '42501';
  END IF;

  IF _central_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.sicoob_centrais WHERE id = _central_id
  ) THEN
    RAISE EXCEPTION 'central inexistente' USING ERRCODE = '23503';
  END IF;

  UPDATE public.profiles SET central_id = _central_id, updated_at = now()
   WHERE user_id = _user_id OR id = _user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'perfil inexistente' USING ERRCODE = 'P0002';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.vincular_usuario_central(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.vincular_usuario_central(uuid, uuid) TO authenticated;

-- 4) Leitura agregada. O usuário da Central vê o consolidado das Singulares
--    da SUA Central; admin/dev enxergam o total. Nenhum outro usuário recebe
--    linha alguma — a função não expõe dado de quem não tem o vínculo.
CREATE OR REPLACE FUNCTION public.central_visao_consolidada(
  _dias integer DEFAULT 90
)
RETURNS TABLE (
  central_id uuid,
  central_name text,
  singular_id uuid,
  singular_name text,
  orcamentos bigint,
  orcamentos_aprovados bigint,
  valor_aprovado numeric,
  pedidos bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  WITH escopo AS (
    -- `cooperativas` e a Singular (mesma leitura da view v_sicoob_hierarchy,
    -- que a producao ja usa): a linha da cooperativa carrega o nome da Singular
    -- e o `central_id` que a liga a Central. Nao existe `cooperativas.singular_id`
    -- no banco real, e as agencias dela sao as linhas de `postos_atendimento`.
    SELECT s.id AS singular_id, s.nome AS singular_name, s.central_id
      FROM public.cooperativas s
     WHERE s.central_id IS NOT NULL
       AND (
         s.central_id = public.get_user_central_id()
         OR has_role(auth.uid(), 'admin'::app_role)
         OR has_role(auth.uid(), 'dev'::app_role)
       )
  ),
  q AS (
    SELECT e.singular_id,
           count(*) FILTER (WHERE o.created_at >= now() - make_interval(days => GREATEST(COALESCE(_dias, 90), 1))) AS orcamentos,
           count(*) FILTER (
             WHERE o.created_at >= now() - make_interval(days => GREATEST(COALESCE(_dias, 90), 1))
               AND o.status::text = 'approved'
           ) AS aprovados,
           COALESCE(sum(o.total) FILTER (
             WHERE o.created_at >= now() - make_interval(days => GREATEST(COALESCE(_dias, 90), 1))
               AND o.status::text = 'approved'
           ), 0) AS valor
      FROM public.quotes o
      JOIN public.postos_atendimento o_pa ON o_pa.id = o.pa_id
      JOIN escopo e ON e.singular_id = o_pa.cooperativa_id
     WHERE o.deleted_at IS NULL
     GROUP BY e.singular_id
  ),
  p AS (
    SELECT e.singular_id, count(*) AS pedidos
      FROM public.sicoob_orders o
      JOIN escopo e ON e.singular_id = o.cooperative_id
     WHERE o.created_at >= now() - make_interval(days => GREATEST(COALESCE(_dias, 90), 1))
     GROUP BY e.singular_id
  )
  SELECT c.id, c.name, e.singular_id, e.singular_name,
         COALESCE(q.orcamentos, 0),
         COALESCE(q.aprovados, 0),
         COALESCE(q.valor, 0),
         COALESCE(p.pedidos, 0)
    FROM escopo e
    JOIN public.sicoob_centrais c ON c.id = e.central_id
    LEFT JOIN q ON q.singular_id = e.singular_id
    LEFT JOIN p ON p.singular_id = e.singular_id
   ORDER BY c.name, e.singular_name;
$$;

REVOKE ALL ON FUNCTION public.central_visao_consolidada(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.central_visao_consolidada(integer) TO authenticated;

COMMENT ON FUNCTION public.central_visao_consolidada(integer) IS
  'SIC-002: consolidado por Singular da Central do usuario logado; admin/dev veem todas.';
