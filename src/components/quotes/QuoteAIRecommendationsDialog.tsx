/**
 * Diálogo de sugestões de IA dentro do construtor de orçamento.
 *
 * O `AIRecommendationsPanel` existia completo (formulário de perfil, ranking por
 * posição, motivos, insights, estados de carregando/erro/vazio) e nenhuma tela o
 * usava — só aparecia no barrel `components/ai/index.ts`. Aqui ele é ligado ao
 * fluxo real: sugere produtos do catálogo já carregado e devolve o escolhido
 * para o orçamento em edição.
 */
import { useMemo } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AIRecommendationsPanel } from '@/components/ai/AIRecommendationsPanel';
import type { ProductForRecommendation } from '@/hooks/useAIRecommendations';

/** Campos que o painel de IA realmente usa — serve tanto o catálogo completo quanto o resumo do orçamento. */
export interface ProdutoParaSugestao {
  id: string;
  name: string;
  description?: string | null;
  price?: number;
  category_name?: string | null;
  materials?: string[];
}

export interface QuoteAIRecommendationsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  products: ProdutoParaSugestao[];
  /** Nome da empresa do orçamento, quando já escolhida. */
  clienteNome?: string | null;
  onProductClick: (productId: string) => void;
}

function faixaDePreco(produto: ProdutoParaSugestao): string | undefined {
  if (typeof produto.price !== 'number' || Number.isNaN(produto.price)) return undefined;
  return `R$ ${produto.price.toFixed(2)}`;
}

function mapearProduto(produto: ProdutoParaSugestao): ProductForRecommendation {
  return {
    id: produto.id,
    name: produto.name,
    category: produto.category_name ?? 'Sem categoria',
    description: produto.description ?? undefined,
    priceRange: faixaDePreco(produto),
    tags: produto.materials?.length ? produto.materials : undefined,
  };
}

export function QuoteAIRecommendationsDialog({
  open,
  onOpenChange,
  products,
  clienteNome,
  onProductClick,
}: QuoteAIRecommendationsDialogProps) {
  const candidatos = useMemo(() => products.map(mapearProduto), [products]);
  const cliente = clienteNome ? { name: clienteNome, company: clienteNome } : undefined;

  const selecionar = (productId: string) => {
    onProductClick(productId);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Sugestões de IA para este orçamento</DialogTitle>
        </DialogHeader>
        <AIRecommendationsPanel
          products={candidatos}
          initialClient={cliente}
          onProductClick={selecionar}
          hideClientForm={Boolean(cliente)}
        />
      </DialogContent>
    </Dialog>
  );
}
