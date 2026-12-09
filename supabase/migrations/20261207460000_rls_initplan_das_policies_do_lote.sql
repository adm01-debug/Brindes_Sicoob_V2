-- Fecha o contrato de initplan do lote 2 (APLICAR 48230477525, 09/12/2026).
--
-- A guarda de contrato do runner (cláusula "rls_auth_initplan_candidate_count = 0")
-- cancelou o lote porque policies criadas por migrations do próprio lote
-- (workflows_ia_persistidos, cupom_resgate_atomico, passkeys_webauthn,
-- plax02_evidencias_de_auditoria, edg45_monitor_de_disponibilidade,
-- doc34_relatorio_mensal_republicado_sem_typo, sic021_verba_pa_trilha_por_trigger)
-- chamam auth.uid() sem o invólucro (SELECT auth.uid()): o Postgres reavalia a
-- função por linha em vez de uma vez por consulta.
--
-- Migration mesclada é imutável; em vez de reescrever as sete, esta migration roda
-- por último no lote e reescreve, com ALTER POLICY, só as policies que a própria
-- guarda do runner reprovaria. Produção hoje tem 0 candidatas (medido em
-- 09/12/2026), então o efeito fora deste lote é nenhum. A semântica não muda:
-- (SELECT auth.uid()) devolve o mesmo valor, só que avaliado uma vez.
DO $rls_initplan$
DECLARE
  r record;
  v_using text;
  v_check text;
  v_sql text;
  v_alvo constant text := '(?<!SELECT )auth\.(uid|role|jwt)\(\)';
BEGIN
  FOR r IN
    SELECT schemaname, tablename, policyname, qual, with_check
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename NOT LIKE 'admin_audit_log_y%'
      AND (
        COALESCE(qual, '') ~ 'auth\.(uid|role|jwt)\(\)'
        OR COALESCE(with_check, '') ~ 'auth\.(uid|role|jwt)\(\)'
      )
      AND CONCAT_WS(' ', qual, with_check) !~* 'select\s+auth\.(uid|role|jwt)\(\)'
    ORDER BY tablename, policyname
  LOOP
    v_using := regexp_replace(r.qual, v_alvo, '(SELECT auth.\1())', 'gi');
    v_check := regexp_replace(r.with_check, v_alvo, '(SELECT auth.\1())', 'gi');
    v_sql := format('ALTER POLICY %I ON %I.%I', r.policyname, r.schemaname, r.tablename);
    IF v_using IS NOT NULL THEN
      v_sql := v_sql || format(' USING (%s)', v_using);
    END IF;
    IF v_check IS NOT NULL THEN
      v_sql := v_sql || format(' WITH CHECK (%s)', v_check);
    END IF;
    EXECUTE v_sql;
    RAISE NOTICE 'initplan: % em %.%', r.policyname, r.schemaname, r.tablename;
  END LOOP;

  IF EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename NOT LIKE 'admin_audit_log_y%'
      AND (
        COALESCE(qual, '') ~ 'auth\.(uid|role|jwt)\(\)'
        OR COALESCE(with_check, '') ~ 'auth\.(uid|role|jwt)\(\)'
      )
      AND CONCAT_WS(' ', qual, with_check) !~* 'select\s+auth\.(uid|role|jwt)\(\)'
  ) THEN
    RAISE EXCEPTION 'Ainda há policy com auth.uid() sem SELECT; lote cancelado.';
  END IF;
END;
$rls_initplan$;
