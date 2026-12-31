import { useState } from 'react';
import { Loader2, RotateCcw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { isQuoteVersionConflict, updateQuoteStatusAtomically } from '@/services/quoteStatusTransition';

interface ReopenExpiredQuoteButtonProps {
  quoteId: string;
  status: string;
  isLatestVersion?: boolean;
  /** PLA-T033: versão que a tela está exibindo. Divergiu no banco = reabrir sobre outra coisa, não sobre esta. */
  rowVersion?: number | null;
  onReopened?: () => void;
}

export function ReopenExpiredQuoteButton({
  quoteId,
  status,
  isLatestVersion = true,
  rowVersion,
  onReopened,
}: ReopenExpiredQuoteButtonProps) {
  const navigate = useNavigate();
  const [reopening, setReopening] = useState(false);

  if (status !== 'expired' || !isLatestVersion) return null;

  const handleReopen = async () => {
    if (reopening) return;
    setReopening(true);
    try {
      await updateQuoteStatusAtomically(
        quoteId,
        'draft',
        'Orçamento expirado reaberto para revisão comercial',
        { observedVersion: rowVersion ?? null },
      );
      onReopened?.();
      toast.success('Orçamento reaberto como rascunho');
      navigate(`/orcamentos/${quoteId}/editar`);
    } catch (error) {
      if (isQuoteVersionConflict(error)) {
        toast.error('Este orçamento mudou enquanto você estava aqui', {
          description: 'Recarregue a página para ver a versão atual antes de reabrir.',
          action: { label: 'Recarregar', onClick: () => window.location.reload() },
        });
        return;
      }
      toast.error('Não foi possível reabrir o orçamento', {
        description:
          error instanceof Error ? error.message : 'Tente novamente em alguns instantes.',
      });
    } finally {
      setReopening(false);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      className="gap-2"
      disabled={reopening}
      onClick={handleReopen}
    >
      {reopening ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : (
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
      )}
      {reopening ? 'Reabrindo...' : 'Reabrir e editar'}
    </Button>
  );
}
