import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/**
 * SIC-030 — curadoria e preço contratado por cooperativa.
 *
 * A tabela é uma lista de exceções: só existe linha para o produto que a
 * cooperativa bloqueou ou cujo preço foi negociado. Produto sem linha continua
 * visível com o preço de tabela do catálogo.
 */
export interface CuradoriaProduto {
  id: string;
  cooperativa_id: string;
  produto_id: string;
  produto_nome: string | null;
  preco_contratado: number | null;
  habilitado: boolean;
  quantidade_minima: number | null;
  observacao: string | null;
  created_at: string;
  updated_at: string;
}

export interface CuradoriaSalvar {
  cooperativaId: string;
  produtoId: string;
  produtoNome?: string | null;
  precoContratado: number | null;
  habilitado: boolean;
  quantidadeMinima: number | null;
  observacao?: string | null;
}

const KEY = (cooperativaId: string | null) => ['sicoob', 'catalogo-cooperativa', cooperativaId];

function normalizar(valor: unknown): number | null {
  if (valor === null || valor === undefined) return null;
  const numero = typeof valor === 'number' ? valor : Number(valor);
  return Number.isFinite(numero) ? numero : null;
}

export function useCuradoriaCooperativa(cooperativaId: string | null) {
  return useQuery({
    queryKey: KEY(cooperativaId),
    enabled: Boolean(cooperativaId),
    queryFn: async (): Promise<CuradoriaProduto[]> => {
      const { data, error } = await supabase
        // Tabela criada pela migration de SIC-030; os tipos gerados só a conhecem
        // depois de aplicada em produção.
        .from('sicoob_catalogo_cooperativa' as never)
        .select('id, cooperativa_id, produto_id, produto_nome, preco_contratado, habilitado, quantidade_minima, observacao, created_at, updated_at')
        .eq('cooperativa_id', cooperativaId as string)
        .order('produto_nome');
      if (error) throw new Error(error.message);
      return (data ?? []).map((linha: Record<string, unknown>) => ({
        ...linha,
        preco_contratado: normalizar(linha.preco_contratado),
      })) as unknown as CuradoriaProduto[];
    },
  });
}

/** Aplica curadoria e preço sobre o catálogo carregado. Puro — testável sem rede. */
export function aplicarCuradoria<
  T extends { id: string; price: number },
>(produtos: T[], curadoria: readonly CuradoriaProduto[]): T[] {
  if (curadoria.length === 0) return produtos;
  const porProduto = new Map(curadoria.map((linha) => [linha.produto_id, linha]));
  return produtos
    .filter((produto) => porProduto.get(produto.id)?.habilitado !== false)
    .map((produto) => {
      const linha = porProduto.get(produto.id);
      if (!linha || linha.preco_contratado === null) return produto;
      return { ...produto, price: linha.preco_contratado };
    });
}

export function useSalvarCuradoria() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (entrada: CuradoriaSalvar) => {
      const { error } = await supabase
        .from('sicoob_catalogo_cooperativa' as never)
        .upsert(
          [{
            cooperativa_id: entrada.cooperativaId,
            produto_id: entrada.produtoId,
            produto_nome: entrada.produtoNome ?? null,
            preco_contratado: entrada.precoContratado,
            habilitado: entrada.habilitado,
            quantidade_minima: entrada.quantidadeMinima,
            observacao: entrada.observacao ?? null,
          }] as never[],
          { onConflict: 'cooperativa_id,produto_id' } as never,
        );
      if (error) throw new Error(error.message);
    },
    onSuccess: (_, entrada) => {
      void queryClient.invalidateQueries({ queryKey: KEY(entrada.cooperativaId) });
    },
  });
}

export function useRemoverCuradoria() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, cooperativaId }: { id: string; cooperativaId: string }) => {
      const { error } = await supabase
        .from('sicoob_catalogo_cooperativa' as never)
        .delete()
        .eq('id', id);
      if (error) throw new Error(error.message);
      return cooperativaId;
    },
    onSuccess: (cooperativaId) => {
      void queryClient.invalidateQueries({ queryKey: KEY(cooperativaId) });
    },
  });
}
