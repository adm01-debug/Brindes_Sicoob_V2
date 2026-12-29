-- DB-15 — Politica unificada de soft-delete (lixeira).
--
-- O ADR 0008 ja aplicou a maior parte: colunas `deleted_at`, indices parciais,
-- `sync_is_active_with_deleted_at()` em `quotes` e `product_groups`, e RLS
-- escondendo excluidos em `quotes`. As pendencias registradas no proprio ADR
-- ("Estado de aplicacao") eram duas:
--   1. `profiles` tem `deleted_at` mas NAO tem o trigger de coerencia;
--   2. nao existe caminho de volta: excluido o orcamento, nem admin consegue
--      ver nem restaurar, porque as policies de SELECT filtram `deleted_at IS NULL`
--      para todo mundo.
-- Esta migration fecha as duas.

-- 1) Coerencia deleted_at -> is_active tambem em profiles (pendencia do ADR).
DROP TRIGGER IF EXISTS sync_profiles_is_active ON public.profiles;
CREATE TRIGGER sync_profiles_is_active
BEFORE UPDATE ON public.profiles
FOR EACH ROW
WHEN (NEW.deleted_at IS DISTINCT FROM OLD.deleted_at)
EXECUTE FUNCTION public.sync_is_active_with_deleted_at();

-- 2) Leitura da lixeira restrita a administracao e auditoria.
--    Nao basta um OR nas policies de escopo: elas sao permissivas e um OR
--    extra nao consegue "ver alem" do filtro existente sem repetir toda a
--    regra de escopo. Por isso a lixeira e exposta por funcao SECURITY DEFINER,
--    que devolve apenas as colunas necessarias para decidir a restauracao.
CREATE OR REPLACE FUNCTION public.listar_orcamentos_excluidos(p_limite integer DEFAULT 50)
RETURNS TABLE (
  id uuid, code text, client_name text, total numeric,
  deleted_at timestamptz, seller_name text, restaurar_permitido boolean
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'dev')) THEN
    RAISE EXCEPTION 'Somente administração acessa a lixeira.' USING ERRCODE = '42501';
  END IF;
  IF p_limite IS NULL OR p_limite < 1 OR p_limite > 200 THEN
    RAISE EXCEPTION 'Limite inválido (1 a 200).' USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  SELECT q.id,
         q.quote_number::text,
         COALESCE(q.client_company, q.client_name),
         q.total,
         q.deleted_at, pr.full_name, true
  FROM public.quotes q
  LEFT JOIN public.profiles pr ON pr.user_id = q.seller_id
  WHERE q.deleted_at IS NOT NULL
  ORDER BY q.deleted_at DESC
  LIMIT p_limite;
END;
$$;
REVOKE ALL ON FUNCTION public.listar_orcamentos_excluidos(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.listar_orcamentos_excluidos(integer) TO authenticated;

-- 3) Restauracao: volta `deleted_at` para NULL e o trigger acima reativa `is_active`.
CREATE OR REPLACE FUNCTION public.restaurar_orcamento_excluido(p_quote_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_afetadas integer;
BEGIN
  IF NOT (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'dev')) THEN
    RAISE EXCEPTION 'Somente administração restaura orçamentos.' USING ERRCODE = '42501';
  END IF;
  IF p_quote_id IS NULL THEN
    RAISE EXCEPTION 'Orçamento não informado.' USING ERRCODE = '22023';
  END IF;

  UPDATE public.quotes SET deleted_at = NULL WHERE id = p_quote_id AND deleted_at IS NOT NULL;
  GET DIAGNOSTICS v_afetadas = ROW_COUNT;
  IF v_afetadas = 0 THEN
    RAISE EXCEPTION 'Orçamento não está na lixeira.' USING ERRCODE = 'P0002';
  END IF;
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.restaurar_orcamento_excluido(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.restaurar_orcamento_excluido(uuid) TO authenticated;

COMMENT ON FUNCTION public.listar_orcamentos_excluidos(integer) IS
  'DB-15: lixeira de orcamentos, para admin/dev. Devolve so o necessario para decidir a restauracao.';
COMMENT ON FUNCTION public.restaurar_orcamento_excluido(uuid) IS
  'DB-15: devolve o orcamento da lixeira; o trigger sync_quotes_is_active reativa is_active.';
