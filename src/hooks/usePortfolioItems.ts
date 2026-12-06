import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';

export type PortfolioItem = Tables<'portfolio_items'>;

export const PORTFOLIO_ITEMS_KEY = 'portfolio-items';

export interface SavePortfolioItemInput {
  id?: string;
  title: string;
  description: string | null;
  image_url: string | null;
  client_name: string | null;
  category: string | null;
  link_url: string | null;
  sort_order: number;
  is_active: boolean;
}

export function mensagemDeFalhaNoCase(error: unknown): string {
  const codigo = (error as { code?: string } | null)?.code;
  if (codigo === '42501') {
    return 'Seu perfil não tem permissão para criar ou editar cases do portfólio.';
  }
  return error instanceof Error ? error.message : 'Não foi possível salvar o case.';
}

/** Lista para a gestão: inclui inativos, por isso exige perfil admin na RLS. */
async function listarCases(): Promise<PortfolioItem[]> {
  const { data, error } = await supabase
    .from('portfolio_items')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

function camposGravaveis(input: SavePortfolioItemInput) {
  return {
    title: input.title,
    description: input.description,
    image_url: input.image_url,
    client_name: input.client_name,
    category: input.category,
    link_url: input.link_url,
    sort_order: input.sort_order,
    is_active: input.is_active,
  };
}

async function salvarCase(input: SavePortfolioItemInput): Promise<void> {
  const campos = camposGravaveis(input);
  if (input.id) {
    const { error } = await supabase.from('portfolio_items').update(campos).eq('id', input.id);
    if (error) throw error;
    return;
  }
  const { error } = await supabase.from('portfolio_items').insert(campos);
  if (error) throw error;
}

async function excluirCase(id: string): Promise<void> {
  const { error } = await supabase.from('portfolio_items').delete().eq('id', id);
  if (error) throw error;
}

export function usePortfolioItems() {
  const queryClient = useQueryClient();
  const invalidar = () => queryClient.invalidateQueries({ queryKey: [PORTFOLIO_ITEMS_KEY] });

  const query = useQuery({ queryKey: [PORTFOLIO_ITEMS_KEY], queryFn: listarCases });

  const saveItem = useMutation({
    mutationFn: salvarCase,
    onSuccess: (_resultado, input) => {
      toast.success(input.id ? 'Case atualizado' : 'Case criado');
      invalidar();
    },
    onError: (error) => toast.error(mensagemDeFalhaNoCase(error)),
  });

  const deleteItem = useMutation({
    mutationFn: excluirCase,
    onSuccess: () => {
      toast.success('Case excluído');
      invalidar();
    },
    onError: (error) => toast.error(mensagemDeFalhaNoCase(error)),
  });

  return {
    items: query.data,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
    saveItem,
    deleteItem,
  };
}
