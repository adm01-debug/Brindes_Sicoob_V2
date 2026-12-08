/**
 * VisualSearchResultsDialog - exibe os produtos devolvidos pela busca por foto.
 *
 * Sem este painel o `visual-search` calculava os candidatos e o resultado era
 * descartado: o palette fechava sem mostrar nada (DB-06).
 */
import { useNavigate } from 'react-router-dom';
import { ImageOff, Sparkles } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { formatCurrency } from '@/lib/format';
import type { ProductAnalysis, SearchResult } from './VisualSearchButton';

export interface VisualSearchOutcome {
  products: SearchResult[];
  analysis: ProductAnalysis;
}

interface VisualSearchResultsDialogProps {
  outcome: VisualSearchOutcome | null;
  onClose: () => void;
}

function KeywordList({ analysis }: { analysis: ProductAnalysis }) {
  if (analysis.keywords.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {analysis.keywords.map((keyword) => (
        <Badge key={keyword} variant="secondary" className="text-[11px] font-normal">
          {keyword}
        </Badge>
      ))}
    </div>
  );
}

export function VisualSearchResultsDialog({ outcome, onClose }: VisualSearchResultsDialogProps) {
  const navigate = useNavigate();
  const open = outcome !== null;
  const products = outcome?.products ?? [];

  const openProduct = (id: string) => {
    onClose();
    navigate(`/produto/${id}`);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
            Produtos parecidos com a sua foto
          </DialogTitle>
          <DialogDescription>
            {outcome
              ? `${products.length} produto(s) encontrado(s). ${outcome.analysis.description}`
              : ''}
          </DialogDescription>
        </DialogHeader>

        {outcome && <KeywordList analysis={outcome.analysis} />}

        {products.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-10 text-center text-sm text-muted-foreground">
            <ImageOff className="h-8 w-8" aria-hidden="true" />
            <p>Nenhum produto do cat?logo ficou parecido o suficiente com a imagem enviada.</p>
            <p>Tente uma foto do produto isolado, com fundo neutro e boa ilumina??o.</p>
          </div>
        ) : (
          <ScrollArea className="max-h-[420px] pr-2">
            <ul className="divide-y">
              {products.map((product) => (
                <li key={product.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{product.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {product.sku} ? {product.category_name || 'Sem categoria'}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-sm font-semibold">
                      {formatCurrency(product.price)}
                    </span>
                    <Button size="sm" variant="outline" onClick={() => openProduct(product.id)}>
                      Abrir
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </ScrollArea>
        )}
      </DialogContent>
    </Dialog>
  );
}
