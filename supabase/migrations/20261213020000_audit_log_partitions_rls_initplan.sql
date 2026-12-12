-- Fecha o initplan das partições mensais de `admin_audit_log`.
--
-- A guarda de contrato do runner (c43, `apply-sicoob-migrations.mjs:1784`) e a
-- migration 20261207460000 exigem `(SELECT auth.uid())` nas policies, e ambas
-- excluem de propósito as partições mensais (`tablename NOT LIKE
-- 'admin_audit_log_y%'` casa `admin_audit_log_y2026_m11`). Só que
-- `ensure_admin_audit_log_partitions()` recriava as duas policies de cada
-- partição nova no padrão antigo, então todo mês nascia policy com `auth.uid()`
-- avaliado por linha — dívida que cresce sozinha via pg_cron e nunca entra no
-- gate. Medido em 12/12/2026: 10 policies em 5 partições (`y2026_m11`,
-- `y2026_m12`, `y2027_m01`, `y2027_m02`, `y2027_m03`) fora do padrão.
--
-- A semântica não muda: `(SELECT auth.uid())` devolve o mesmo valor, avaliado
-- uma vez por consulta em vez de uma vez por linha. Idempotente: a função é
-- redefinida e as policies existentes são recriadas com a mesma expressão.

CREATE OR REPLACE FUNCTION public.ensure_admin_audit_log_partitions(months_ahead integer DEFAULT 3)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_month date;
  v_name text;
BEGIN
  FOR i IN 0..months_ahead LOOP
    v_month := date_trunc('month', now())::date + (i || ' months')::interval;
    v_name := 'admin_audit_log_y' || to_char(v_month, 'YYYY') || '_m' || to_char(v_month, 'MM');
    EXECUTE format(
      'CREATE TABLE IF NOT EXISTS public.%I PARTITION OF public.admin_audit_log FOR VALUES FROM (%L) TO (%L)',
      v_name, v_month, v_month + interval '1 month'
    );
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', v_name);
    EXECUTE format('DROP POLICY IF EXISTS "Admins can insert audit logs" ON public.%I', v_name);
    EXECUTE format($p$CREATE POLICY "Admins can insert audit logs" ON public.%I FOR INSERT WITH CHECK (has_role((SELECT auth.uid()), 'admin'::app_role))$p$, v_name);
    EXECUTE format('DROP POLICY IF EXISTS "Admins can view audit logs" ON public.%I', v_name);
    EXECUTE format($p$CREATE POLICY "Admins can view audit logs" ON public.%I FOR SELECT USING (has_role((SELECT auth.uid()), 'admin'::app_role))$p$, v_name);
      -- Toda particao nova precisa repetir RLS + policies + revoke de TRUNCATE
    -- manualmente -- particao filha NAO herda isso do pai automaticamente.
    EXECUTE format('REVOKE TRUNCATE ON public.%I FROM anon, authenticated', v_name);
  END LOOP;
END;
$function$;

REVOKE ALL ON FUNCTION public.ensure_admin_audit_log_partitions(integer) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.ensure_admin_audit_log_partitions(integer) FROM anon, authenticated;

-- Repara as partições já criadas com o padrão antigo. Percorre o catálogo em vez
-- de uma lista fixa, então partições futuras que escapem do cron também entram.
DO $audit_log_initplan$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT c.relname AS tabela
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind = 'r'
      AND c.relispartition
      AND c.relname ~ '^admin_audit_log_y[0-9]{4}(_m[0-9]{2})?$'
    ORDER BY c.relname
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', r.tabela);
    EXECUTE format('DROP POLICY IF EXISTS "Admins can insert audit logs" ON public.%I', r.tabela);
    EXECUTE format($p$CREATE POLICY "Admins can insert audit logs" ON public.%I FOR INSERT WITH CHECK (has_role((SELECT auth.uid()), 'admin'::app_role))$p$, r.tabela);
    EXECUTE format('DROP POLICY IF EXISTS "Admins can view audit logs" ON public.%I', r.tabela);
    EXECUTE format($p$CREATE POLICY "Admins can view audit logs" ON public.%I FOR SELECT USING (has_role((SELECT auth.uid()), 'admin'::app_role))$p$, r.tabela);
    RAISE NOTICE 'initplan: policies de % reescritas', r.tabela;
  END LOOP;

  IF EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename ~ '^admin_audit_log_y[0-9]{4}(_m[0-9]{2})?$'
      AND (
        COALESCE(qual, '') ~ 'auth\.(uid|role|jwt)\(\)'
        OR COALESCE(with_check, '') ~ 'auth\.(uid|role|jwt)\(\)'
      )
      AND CONCAT_WS(' ', qual, with_check) !~* 'select\s+auth\.(uid|role|jwt)\(\)'
  ) THEN
    RAISE EXCEPTION 'Ainda há policy de admin_audit_log com auth.uid() sem SELECT; migration cancelada.';
  END IF;
END $audit_log_initplan$;

COMMENT ON FUNCTION public.ensure_admin_audit_log_partitions(integer)
  IS 'Cria partições mensais de admin_audit_log com RLS e policies no padrão initplan ((SELECT auth.uid())).';
