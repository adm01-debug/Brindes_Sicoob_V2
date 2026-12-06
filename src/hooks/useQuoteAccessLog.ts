import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';

/**
 * Trilha de acessos do orçamento (`public.quote_audit_logs`).
 * A escrita passa pelo RPC `log_quote_action`, que é SECURITY DEFINER e grava
 * IP e user-agent a partir dos cabeçalhos da requisição; a leitura é limitada
 * pela RLS da tabela ao admin e ao vendedor dono do orçamento.
 */
export type QuoteAccessAction = 'viewed' | 'pdf_downloaded' | 'approval_link_shared';

export interface QuoteAccessEntry {
  id: string;
  action: string;
  created_at: string | null;
  ip_address: string | null;
  user_agent: string | null;
  metadata: Json | null;
  user_id: string | null;
  user_name: string;
}

/**
 * Registra um acesso. A trilha é um registro paralelo: se falhar, a ação do
 * usuário (abrir, baixar PDF, compartilhar link) não pode ser interrompida.
 */
export async function registrarAcessoOrcamento(
  quoteId: string,
  action: QuoteAccessAction,
  metadata: Record<string, Json> = {},
): Promise<boolean> {
  const { error } = await supabase.rpc('log_quote_action', {
    _quote_id: quoteId,
    _action: action,
    _metadata: metadata as Json,
  });
  if (error) {
    console.warn(`[quote-access-log] não registrou "${action}":`, error.message);
    return false;
  }
  return true;
}

async function nomesPorUsuario(userIds: string[]): Promise<Record<string, string>> {
  if (userIds.length === 0) return {};
  const { data } = await supabase
    .from('profiles')
    .select('user_id, full_name')
    .in('user_id', userIds);
  return Object.fromEntries((data ?? []).map((p) => [p.user_id, p.full_name ?? '']));
}

export async function buscarAcessosOrcamento(quoteId: string): Promise<QuoteAccessEntry[]> {
  const { data, error } = await supabase
    .from('quote_audit_logs')
    .select('id, action, created_at, ip_address, user_agent, metadata, user_id')
    .eq('quote_id', quoteId)
    .order('created_at', { ascending: false })
    .limit(200);

  if (error) throw new Error(error.message);

  const linhas = data ?? [];
  const nomes = await nomesPorUsuario([
    ...new Set(linhas.map((l) => l.user_id).filter((id): id is string => Boolean(id))),
  ]);

  return linhas.map((linha) => ({
    ...linha,
    user_name: (linha.user_id ? nomes[linha.user_id] : '') || 'Usuário',
  }));
}

export function useQuoteAccessLog(quoteId: string | undefined) {
  const [entries, setEntries] = useState<QuoteAccessEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!quoteId) return;
    setIsLoading(true);
    setError(null);
    try {
      setEntries(await buscarAcessosOrcamento(quoteId));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Não foi possível carregar a trilha de acessos.');
    } finally {
      setIsLoading(false);
    }
  }, [quoteId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { entries, isLoading, error, reload };
}
