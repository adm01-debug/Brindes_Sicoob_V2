-- DB-29: a leitura de `telemetry_events` comparava o papel por nome, dentro da policy.
--
-- A policy `sicoob_merged_4bb6533070d1ac18_select` era:
--
--   USING (((pg_has_role(CURRENT_USER, 'authenticated', 'member')
--            AND public.is_supervisor_or_above(auth.uid()))
--           OR (true AND EXISTS (SELECT 1 FROM public.user_roles
--                                 WHERE user_id = auth.uid()
--                                   AND role IN ('dev','supervisor','gestor_compras')))))
--
-- Tres problemas, medidos num Postgres descartavel com as roles e o RLS reais:
--
-- 1. **`permission denied for table user_roles`.** O `authenticated` nao tem
--    GRANT em `public.user_roles` (o baseline nao tem nenhum GRANT nessa tabela)
--    e a subconsulta da policy roda com os privilegios de quem consulta. Toda
--    leitura de `telemetry_events` por `authenticated` estourava em runtime —
--    nao era "nega acesso", era erro 500. As outras 91 policies que citam
--    `user_roles` nao tem o problema porque chamam helpers `SECURITY DEFINER`
--    (`is_admin`, `is_dev`, `is_supervisor_or_above`), que e o padrao do schema.
-- 2. `pg_has_role(CURRENT_USER, 'authenticated', 'member')` nao expressa papel de
--    negocio — e ruido herdado de uma consolidacao de policies.
-- 3. A lista de papeis estava escrita a mao, diferente do helper.
--
-- Correcao: helper com nome de negocio — `can_read_telemetry` — `SECURITY DEFINER`
-- como os demais. Quem lia continua lendo: dev, supervisor, gestor_compras
-- (lista literal da policy) mais admin e manager (que ja entravam pela primeira
-- clausula, via `is_supervisor_or_above`). O conjunto efetivo medido e o mesmo;
-- o que muda e que agora funciona e a regra esta num lugar so.
--
-- Reversao no fim do arquivo.

CREATE OR REPLACE FUNCTION public.can_read_telemetry(_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $fn$
  SELECT _user_id IS NOT NULL
     AND (auth.role() = 'service_role' OR _user_id = auth.uid())
     AND EXISTS (
       SELECT 1 FROM public.user_roles
        WHERE user_id = _user_id
          AND role IN (
            'dev'::public.app_role,
            'supervisor'::public.app_role,
            'gestor_compras'::public.app_role,
            'admin'::public.app_role,
            'manager'::public.app_role
          )
     )
$fn$;

COMMENT ON FUNCTION public.can_read_telemetry(uuid) IS
  'DB-29: quem le telemetria (dev, supervisor, gestor_compras, admin, manager). Substitui a lista de papeis repetida dentro da policy.';

REVOKE ALL ON FUNCTION public.can_read_telemetry(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_read_telemetry(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS sicoob_merged_4bb6533070d1ac18_select ON public.telemetry_events;

CREATE POLICY sicoob_merged_4bb6533070d1ac18_select
  ON public.telemetry_events
  FOR SELECT
  TO authenticated, service_role
  USING (public.can_read_telemetry((SELECT auth.uid())));

-- Reversao:
--   DROP POLICY IF EXISTS sicoob_merged_4bb6533070d1ac18_select ON public.telemetry_events;
--   CREATE POLICY sicoob_merged_4bb6533070d1ac18_select ON public.telemetry_events
--     FOR SELECT TO authenticated, service_role
--     USING (((pg_has_role(CURRENT_USER, 'authenticated'::name, 'member'::text)
--              AND public.is_supervisor_or_above((SELECT auth.uid())))
--             OR (true AND (EXISTS (SELECT 1 FROM public.user_roles
--                                    WHERE user_roles.user_id = (SELECT auth.uid())
--                                      AND user_roles.role = ANY (ARRAY['dev','supervisor','gestor_compras'])))));
--   DROP FUNCTION IF EXISTS public.can_read_telemetry(uuid);
