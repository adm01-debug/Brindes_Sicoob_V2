/**
 * Concessões de escopo FULL já aprovadas (`public.v_full_scope_grants`).
 *
 * O painel de tentativas bloqueadas lê `admin_audit_log`; esta view é o outro
 * lado do mesmo controle — o que foi *concedido*. A escrita vem de
 * `log_full_scope_grant`, chamada pelas edges `mcp-keys-issue`,
 * `mcp-keys-rotate` e `mcp-keys-update`, e grava em `step_up_audit_log`.
 *
 * `error` é exposto de propósito: falha de consulta aqui não pode virar
 * "nenhuma concessão registrada" — são coisas opostas numa auditoria.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';

export interface FullScopeGrantRow {
  audit_id: string | null;
  granted_at: string | null;
  granted_to_user_id: string | null;
  granted_to_name: string | null;
  granted_to_email: string | null;
  step_up_action: string | null;
  operation: string | null;
  key_id: string | null;
  key_prefix: string | null;
  key_expires_at: string | null;
  justification: string | null;
  ip_address: string | null;
  user_agent: string | null;
  request_id: string | null;
  verifications_applied: Json | null;
}

const COLUNAS =
  'audit_id, granted_at, granted_to_user_id, granted_to_name, granted_to_email, step_up_action, operation, key_id, key_prefix, key_expires_at, justification, ip_address, user_agent, request_id, verifications_applied';

export function filtrarConcessoes(rows: FullScopeGrantRow[], busca: string): FullScopeGrantRow[] {
  if (!busca.trim()) return rows;
  const termo = busca.trim().toLowerCase();
  return rows.filter((row) =>
    `${row.granted_to_name ?? ''} ${row.granted_to_email ?? ''} ${row.granted_to_user_id ?? ''} ${row.key_prefix ?? ''} ${row.operation ?? ''}`
      .toLowerCase()
      .includes(termo),
  );
}

export function useFullScopeGrants() {
  const [allRows, setAllRows] = useState<FullScopeGrantRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busca, setBusca] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error: erro } = await supabase
      .from('v_full_scope_grants')
      .select(COLUNAS)
      .order('granted_at', { ascending: false })
      .limit(200);
    if (erro) {
      setError(erro.message);
      setAllRows([]);
    } else {
      setAllRows((data ?? []) as FullScopeGrantRow[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const rows = useMemo(() => filtrarConcessoes(allRows, busca), [allRows, busca]);

  return { rows, total: allRows.length, loading, error, busca, setBusca, reload: load };
}
