import { Button } from '@/components/ui/button';

/** E408: a leitura das cores falhou. Nada é liberado e nada é afirmado sobre o produto. */
export function ErroPaleta({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="space-y-2 rounded-lg border border-destructive/40 p-3 text-center">
      <p className="text-sm text-destructive">
        Não foi possível conferir as cores aprovadas.
      </p>
      <Button type="button" variant="outline" size="sm" onClick={() => onRetry()}>
        Tentar de novo
      </Button>
    </div>
  );
}
