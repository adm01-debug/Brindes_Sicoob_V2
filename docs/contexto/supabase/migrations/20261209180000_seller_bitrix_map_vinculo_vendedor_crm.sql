-- EDG-12: vinculo vendedor -> responsavel no Bitrix24 sai do codigo (SELLER_EMAIL_MAP)
-- e passa a viver no banco.
--
-- Causa (medida em 09/12/2026 em producao, cfmzkthhgliqelozlmwu, somente leitura):
--   * `supabase/functions/sync-quote-bitrix/index.ts` resolvia o responsavel do
--     orcamento por um mapa de 7 e-mails fixo no codigo; vendedor novo caia em
--     `seller_not_found_in_map` e o orcamento entrava no CRM SEM responsavel;
--   * nao existe nenhuma tabela de vinculo (`seller_bitrix_map` ausente);
--   * `quotes` tem 0 linhas, entao a estreia nao carrega dado legado.
--
-- Chave = e-mail em minusculas (o mesmo criterio do mapa antigo, sem depender de
-- auth.users). Leitura e escrita: `can_manage_connections()` (supervisor ou acima,
-- helper semantico), pois e configuracao de integracao e vive em /admin/conexoes.
-- A edge le com service_role. Vendedor nao enxerga o mapa dos outros.
--
-- Esta migration NAO cria fila, worker nem cron: o reenvio e manual (botao no
-- orcamento) e o n8n resolve criar/atualizar pelo quote_id interno (idempotente).

CREATE TABLE IF NOT EXISTS public.seller_bitrix_map (
  email text PRIMARY KEY
    CHECK (email = lower(btrim(email)) AND length(email) BETWEEN 5 AND 254 AND position('@' IN email) > 1),
  bitrix_seller_id integer NOT NULL CHECK (bitrix_seller_id > 0),
  ativo boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

ALTER TABLE public.seller_bitrix_map ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.seller_bitrix_map FROM PUBLIC;
REVOKE ALL ON TABLE public.seller_bitrix_map FROM anon;
REVOKE ALL ON TABLE public.seller_bitrix_map FROM authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.seller_bitrix_map TO authenticated;
GRANT ALL ON TABLE public.seller_bitrix_map TO service_role;

DROP POLICY IF EXISTS "seller_bitrix_map_select_conexoes" ON public.seller_bitrix_map;
CREATE POLICY "seller_bitrix_map_select_conexoes"
  ON public.seller_bitrix_map FOR SELECT TO authenticated
  USING (public.can_manage_connections((SELECT auth.uid())));

DROP POLICY IF EXISTS "seller_bitrix_map_insert_conexoes" ON public.seller_bitrix_map;
CREATE POLICY "seller_bitrix_map_insert_conexoes"
  ON public.seller_bitrix_map FOR INSERT TO authenticated
  WITH CHECK (
    public.can_manage_connections((SELECT auth.uid()))
    AND updated_by IS NOT DISTINCT FROM (SELECT auth.uid())
  );

DROP POLICY IF EXISTS "seller_bitrix_map_update_conexoes" ON public.seller_bitrix_map;
CREATE POLICY "seller_bitrix_map_update_conexoes"
  ON public.seller_bitrix_map FOR UPDATE TO authenticated
  USING (public.can_manage_connections((SELECT auth.uid())))
  WITH CHECK (
    public.can_manage_connections((SELECT auth.uid()))
    AND updated_by IS NOT DISTINCT FROM (SELECT auth.uid())
  );

DROP POLICY IF EXISTS "seller_bitrix_map_delete_conexoes" ON public.seller_bitrix_map;
CREATE POLICY "seller_bitrix_map_delete_conexoes"
  ON public.seller_bitrix_map FOR DELETE TO authenticated
  USING (public.can_manage_connections((SELECT auth.uid())));

-- Semente: os 7 vendedores que estavam no codigo da edge. Reexecutar nao sobrescreve
-- ajuste feito pelo painel.
INSERT INTO public.seller_bitrix_map (email, bitrix_seller_id) VALUES
  ('comercial01@promobrindes.com.br', 8),
  ('henrique.silva@promobrindes.com.br', 10),
  ('comercial03@promobrindes.com.br', 16),
  ('comercial04@promobrindes.com.br', 5174),
  ('comercial06@promobrindes.com.br', 5176),
  ('comercial05@promobrindes.com.br', 5180),
  ('comercial07@promobrindes.com.br', 16558)
ON CONFLICT (email) DO NOTHING;

COMMENT ON TABLE public.seller_bitrix_map IS
'EDG-12: vinculo e-mail do vendedor -> ID numerico do responsavel no Bitrix24, usado por sync-quote-bitrix (payload.seller_id). Leitura/escrita por can_manage_connections() em /admin/conexoes; a edge le com service_role.';

DO $assert$
BEGIN
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.seller_bitrix_map'::regclass) THEN
    RAISE EXCEPTION 'RLS desligada em seller_bitrix_map';
  END IF;
  IF has_table_privilege('anon', 'public.seller_bitrix_map', 'SELECT') THEN
    RAISE EXCEPTION 'seller_bitrix_map legivel por anon';
  END IF;
  IF NOT has_table_privilege('service_role', 'public.seller_bitrix_map', 'SELECT') THEN
    RAISE EXCEPTION 'seller_bitrix_map sem SELECT para service_role';
  END IF;
END $assert$;

-- =====================================================
-- Down (reversao)
-- =====================================================
--   DROP TABLE public.seller_bitrix_map;  -- backup antes: _backup_seller_bitrix_map_YYYYMMDD
