/**
 * Consolidações de orçamento já feitas (`quote_consolidations`).
 *
 * A RPC `consolidate_sicoob_quotes` insere nesta tabela e a única consequência
 * visível era o orçamento sair da lista de pendentes
 * (`QuoteService.listToConsolidate` filtra `consolidation_id IS NULL`). Sem
 * leitor, o comprador não tinha como acompanhar o que consolidou.
 */
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface QuoteConsolidationRow {
  id: string;
  status: string | null;
  notes: string | null;
  created_at: string | null;
  consolidated_by: string | null;
  consolidated_by_name: string;
  quotes: Array<{ id: string; quote_number: string | null; status: string | null }>;
}

export const QUOTE_CONSOLIDATIONS_KEY = 'quote-consolidations';

const COLUNAS = 'id, status, notes, created_at, consolidated_by, quotes(id, quote_number, status)';

export async function buscarConsolidacoesDaSingular(
  singularId: string,
): Promise<QuoteConsolidationRow[]> {
  const { data, error } = await supabase
    .from('quote_consolidations')
    .select(COLUNAS)
    .eq('singular_id', singularId)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);

  const linhas = (data ?? []) as unknown as Array<
    Omit<QuoteConsolidationRow, 'consolidated_by_name'>
  >;
  const ids = [
    ...new Set(linhas.map((linha) => linha.consolidated_by).filter(Boolean)),
  ] as string[];
  const nomes = new Map<string, string>();
  if (ids.length > 0) {
    // Perfil de outro comprador pode ser negado pela RLS: o nome é enfeite, a
    // consolidação continua visível sem ele.
    const { data: perfis } = await supabase
      .from('profiles')
      .select('user_id, full_name')
      .in('user_id', ids);
    for (const perfil of perfis ?? []) {
      if (perfil.full_name) nomes.set(perfil.user_id, perfil.full_name);
    }
  }

  return linhas.map((linha) => ({
    ...linha,
    quotes: linha.quotes ?? [],
    consolidated_by_name: (linha.consolidated_by && nomes.get(linha.consolidated_by)) || 'Usuário',
  }));
}

export function useQuoteConsolidations(singularId: string | null) {
  return useQuery({
    queryKey: [QUOTE_CONSOLIDATIONS_KEY, singularId],
    enabled: Boolean(singularId),
    queryFn: () => buscarConsolidacoesDaSingular(singularId as string),
  });
}
