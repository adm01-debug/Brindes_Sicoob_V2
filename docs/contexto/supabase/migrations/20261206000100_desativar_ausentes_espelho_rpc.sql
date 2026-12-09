-- DAT-01 / DAT-02: desativacao das linhas que sumiram da origem.
--
-- Por que existe: a edge marcava as ausentes com um `UPDATE ... NOT IN (ids)`
-- via PostgREST. Com 754 fornecedores a lista de ids passa do limite de URL e
-- o PostgREST responde 400, deixando a rodada pela metade (upsert ok, desativacao
-- falhando). A comparacao agora acontece dentro do banco.

CREATE OR REPLACE FUNCTION public.desativar_ausentes_espelho(
  p_tabela text,
  p_ids uuid[] DEFAULT '{}'::uuid[]
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_desativados integer := 0;
BEGIN
  IF p_tabela NOT IN ('espelho_fornecedores', 'espelho_transportadoras', 'espelho_colaboradores') THEN
    RAISE EXCEPTION 'tabela de espelho desconhecida: %', p_tabela;
  END IF;

  EXECUTE format(
    'UPDATE public.%I SET ativo = false, updated_at = now()
      WHERE ativo = true
        AND NOT (source_id = ANY($1))',
    p_tabela
  ) USING COALESCE(p_ids, '{}'::uuid[]);

  GET DIAGNOSTICS v_desativados = ROW_COUNT;
  RETURN v_desativados;
END
$function$;

COMMENT ON FUNCTION public.desativar_ausentes_espelho(text, uuid[]) IS
'DAT-01/DAT-02: desativa linhas do espelho que nao vieram na rodada de sincronizacao. Nao apaga nada.';

REVOKE ALL ON FUNCTION public.desativar_ausentes_espelho(text, uuid[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.desativar_ausentes_espelho(text, uuid[]) FROM anon;
REVOKE ALL ON FUNCTION public.desativar_ausentes_espelho(text, uuid[]) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.desativar_ausentes_espelho(text, uuid[]) TO service_role;
