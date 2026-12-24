import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { PageSEO } from '@/components/seo/PageSEO';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { CheckCircle2, XCircle, RotateCcw, Image as ImageIcon, FileText } from 'lucide-react';
import { toast } from 'sonner';
import { Link } from 'react-router-dom';
import {
  brandCompetenceService,
  type PendingBrandArtwork,
} from '@/services/sicoob/brandCompetenceService';

const getErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : 'Erro desconhecido';

type ArtworkDecision = 'approved' | 'rejected' | 'revision';

async function assinarArquivo(path: string): Promise<string | null> {
  const { data } = await supabase.storage.from('sicoob-order-documents').createSignedUrl(path, 300);
  return data?.signedUrl ?? null;
}

function isPdf(path: string): boolean {
  return path.toLowerCase().endsWith('.pdf');
}

function FeedbackDialog({
  isOpen,
  setIsOpen,
  decision,
  feedback,
  setFeedback,
  onConfirm,
  isSaving,
}: {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  decision: ArtworkDecision | null;
  feedback: string;
  setFeedback: (value: string) => void;
  onConfirm: () => void;
  isSaving: boolean;
}) {
  const titulo = decision === 'rejected' ? 'Rejeitar arte' : 'Pedir revisão da arte';
  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          <DialogDescription>
            Explique o motivo (ao menos 10 caracteres) para o responsável ajustar a arte.
          </DialogDescription>
        </DialogHeader>
        <Textarea
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          placeholder="O logotipo não segue o manual de marca vigente..."
          minLength={10}
          rows={4}
        />
        <DialogFooter>
          <Button variant="outline" onClick={() => setIsOpen(false)}>
            Cancelar
          </Button>
          <Button onClick={onConfirm} disabled={isSaving || feedback.trim().length < 10}>
            {isSaving ? 'Enviando...' : 'Confirmar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function QueueRow({
  item,
  onApprove,
  onOpenFeedback,
}: {
  item: PendingBrandArtwork;
  onApprove: (item: PendingBrandArtwork) => void;
  onOpenFeedback: (item: PendingBrandArtwork, decision: ArtworkDecision) => void;
}) {
  const [preview, setPreview] = useState<string | null>(null);

  const handlePreview = async () => {
    if (preview) {
      setPreview(null);
      return;
    }
    const url = await assinarArquivo(item.file_path);
    setPreview(url);
  };

  return (
    <TableRow>
      <TableCell className="font-medium">
        <Link to={`/sicoob/pedidos/${item.order_id}`} className="hover:underline">
          {item.order_number}
        </Link>
      </TableCell>
      <TableCell className="text-muted-foreground">{item.cooperative_name ?? '—'}</TableCell>
      <TableCell>v{item.version}</TableCell>
      <TableCell>{new Date(item.created_at).toLocaleDateString('pt-BR')}</TableCell>
      <TableCell>
        <Button variant="ghost" size="sm" onClick={() => void handlePreview()}>
          {isPdf(item.file_path) ? <FileText className="mr-2 h-4 w-4" /> : <ImageIcon className="mr-2 h-4 w-4" />}
          {preview ? 'Ocultar' : 'Ver arte'}
        </Button>
        {preview && (
          <a href={preview} target="_blank" rel="noreferrer" className="ml-2 text-xs text-primary underline">
            abrir em nova aba
          </a>
        )}
      </TableCell>
      <TableCell className="sticky right-0 bg-card px-2 text-right space-x-1">
        <Button variant="ghost" size="icon" aria-label="Aprovar arte" onClick={() => onApprove(item)}>
          <CheckCircle2 className="h-4 w-4 text-status-completed" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Pedir revisão"
          onClick={() => onOpenFeedback(item, 'revision')}
        >
          <RotateCcw className="h-4 w-4 text-status-production" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Rejeitar arte"
          onClick={() => onOpenFeedback(item, 'rejected')}
        >
          <XCircle className="h-4 w-4 text-destructive" />
        </Button>
      </TableCell>
    </TableRow>
  );
}

export default function BrandArtworkQueuePage() {
  const queryClient = useQueryClient();
  const [feedbackTarget, setFeedbackTarget] = useState<{
    item: PendingBrandArtwork;
    decision: ArtworkDecision;
  } | null>(null);
  const [feedback, setFeedback] = useState('');

  const { data: queue, isLoading } = useQuery({
    queryKey: ['sicoob_brand_artwork_queue'],
    queryFn: () => brandCompetenceService.listPendingArtworkQueue(),
    refetchInterval: 60_000,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['sicoob_brand_artwork_queue'] });

  const decideMutation = useMutation({
    mutationFn: async ({ id, status, note }: { id: string; status: ArtworkDecision; note?: string | null }) => {
      const { error } = await supabase
        .rpc('decide_sicoob_order_artwork', { p_artwork_id: id, p_status: status, p_feedback: note ?? undefined });
      if (error) throw new Error(error.message);
    },
    onSuccess: (_data, variables) => {
      const mensagens: Record<ArtworkDecision, string> = {
        approved: 'Arte aprovada',
        rejected: 'Arte rejeitada',
        revision: 'Revisão solicitada',
      };
      toast.success(mensagens[variables.status]);
      setFeedbackTarget(null);
      setFeedback('');
      void invalidate();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const handleApprove = (item: PendingBrandArtwork) => {
    decideMutation.mutate({ id: item.artwork_id, status: 'approved' });
  };

  const handleOpenFeedback = (item: PendingBrandArtwork, decision: ArtworkDecision) => {
    setFeedbackTarget({ item, decision });
    setFeedback('');
  };

  const handleConfirmFeedback = () => {
    if (!feedbackTarget) return;
    decideMutation.mutate({
      id: feedbackTarget.item.artwork_id,
      status: feedbackTarget.decision,
      note: feedback,
    });
  };

  return (
    <>
      <PageSEO
        title="Fila de artes para o marketing"
        description="Artes pendentes de decisão de marca, separada da alçada financeira do pedido"
      />
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Fila de artes para o marketing</h1>
          <p className="text-sm text-muted-foreground">
            Só aparece aqui quem tem competência de marca para a cooperativa do pedido. A
            produção só libera com a arte aprovada aqui e o pedido confirmado na alçada
            financeira.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Pendentes de decisão</CardTitle>
            <CardDescription>
              {isLoading ? 'Carregando...' : `${(queue ?? []).length} arte(s) aguardando decisão`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {(queue ?? []).length === 0 && !isLoading ? (
              <p className="text-sm text-muted-foreground">Nenhuma arte pendente para sua competência.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Pedido</TableHead>
                    <TableHead>Cooperativa</TableHead>
                    <TableHead>Versão</TableHead>
                    <TableHead>Enviada em</TableHead>
                    <TableHead>Arte</TableHead>
                    <TableHead className="sticky right-0 bg-card bg-gradient-to-r from-primary/5 to-primary/5 px-2 text-right">Decisão</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(queue ?? []).map((item) => (
                    <QueueRow
                      key={item.artwork_id}
                      item={item}
                      onApprove={handleApprove}
                      onOpenFeedback={handleOpenFeedback}
                    />
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <FeedbackDialog
        isOpen={feedbackTarget !== null}
        setIsOpen={(open) => !open && setFeedbackTarget(null)}
        decision={feedbackTarget?.decision ?? null}
        feedback={feedback}
        setFeedback={setFeedback}
        onConfirm={handleConfirmFeedback}
        isSaving={decideMutation.isPending}
      />
    </>
  );
}