/**
 * SIC-090 — orçamento de kit que precisa de conferência física.
 *
 * O servidor calcula a ocupação da caixa ao criar o orçamento. Quando o
 * catálogo não tem dimensão ou peso de algum item, o orçamento nasce marcado
 * para revisão técnica em vez de presumir que cabe. Sem este aviso, o sinal
 * ficava só no banco e o problema aparecia na separação — depois da aprovação.
 */
import { AlertTriangle, Box } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import type { Quote } from '@/hooks/quotes/quoteTypes';

export function KitPhysicalReviewBanner({ quote }: { quote: Pick<Quote, 'kit_conferencia_fisica' | 'kit_conferencia_motivo' | 'kit_ocupacao_percent'> }) {
  if (quote.kit_conferencia_fisica !== 'revisao_tecnica') return null;
  return (
    <Alert variant="default" className="border-amber-500/50 bg-amber-50 text-amber-900">
      <AlertTriangle className="h-4 w-4" />
      <AlertTitle>Conferência física do kit pendente</AlertTitle>
      <AlertDescription>
        {quote.kit_conferencia_motivo ?? 'Falta dado de dimensão ou peso para conferir se o kit cabe na caixa.'}
        {' '}Confira a embalagem com a produção antes de separar este orçamento.
      </AlertDescription>
    </Alert>
  );
}

/** Mostra a ocupação já conferida, quando ela existe. */
export function KitOccupancyBadge({ percent }: { percent: number | null | undefined }) {
  if (percent === null || percent === undefined) return null;
  const cor = percent > 100 ? 'text-destructive' : percent >= 85 ? 'text-amber-700' : 'text-muted-foreground';
  return (
    <span className={`inline-flex items-center gap-1 text-xs ${cor}`}>
      <Box className="h-3 w-3" /> Ocupação da caixa: {percent}%
    </span>
  );
}
