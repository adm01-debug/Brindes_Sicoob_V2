-- DB-28: `check_security_health()` devolvia `system_status` fixo em 'SECURE'.
-- Um relatorio de "sistema seguro" que nao mede nada da falsa garantia em auditoria.
-- Passa a derivar o status dos achados reais da ultima auditoria de RLS.
--
-- Estado medido em producao (2026-12-08): 248 tabelas em public, 247 com RLS,
-- score 99.59, ultima auditoria em 2026-11-27 (11 dias). Por isso o limiar de
-- SECURE e >= 99 e o de STALE e 7 dias: score alto com dado velho nao e prova
-- de sistema seguro.
CREATE OR REPLACE FUNCTION public.check_security_health()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_rls_score DECIMAL;
    v_audit_count INTEGER;
    v_audited_at TIMESTAMPTZ;
    v_status TEXT;
BEGIN
    SELECT score, audited_at INTO v_rls_score, v_audited_at
    FROM public.qa_rls_audits
    ORDER BY audited_at DESC NULLS LAST
    LIMIT 1;

    SELECT count(*) INTO v_audit_count
    FROM public.admin_config_audit
    WHERE changed_at > now() - interval '24 hours';

    IF v_audited_at IS NULL THEN
        v_status := 'UNKNOWN';
    ELSIF v_audited_at < now() - interval '7 days' THEN
        v_status := 'STALE';
    ELSIF COALESCE(v_rls_score, 0) >= 99 THEN
        v_status := 'SECURE';
    ELSIF COALESCE(v_rls_score, 0) >= 80 THEN
        v_status := 'DEGRADED';
    ELSE
        v_status := 'AT_RISK';
    END IF;

    RETURN jsonb_build_object(
        'rls_health', COALESCE(v_rls_score, 0),
        'rls_audited_at', v_audited_at,
        'recent_admin_changes', v_audit_count,
        'system_status', v_status,
        'last_check', now()
    );
END;
$function$;

COMMENT ON FUNCTION public.check_security_health() IS
  'DB-28: system_status calculado do score da ultima auditoria de RLS (UNKNOWN/STALE/SECURE/DEGRADED/AT_RISK).';
