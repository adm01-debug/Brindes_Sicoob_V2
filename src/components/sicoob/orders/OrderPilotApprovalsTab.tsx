import { useRef, useState, type ChangeEvent, type RefObject } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { 
  CheckCircle, 
  XCircle, 
  RefreshCw, 
  Image as ImageIcon,
  MessageSquare,
  AlertCircle,
  Upload,
  ExternalLink,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useOrderPilotApprovals, type OrderArtworkItem, type OrderPilotApproval } from "@/hooks/orders/extensions";
import { Badge } from "@/components/ui/badge";
import { compareArtworkVersions } from "@/lib/sicoob/artworkComparison";
import { toast } from "sonner";

const WHOLE_ORDER_SCOPE = "__order__";

function describeScope(itemId: string | null, items: OrderArtworkItem[]): string {
  if (!itemId) return "Pedido inteiro";
  const item = items.find(candidate => candidate.id === itemId);
  if (!item) return "Item removido";
  const variant = [item.color_name, item.size_code].filter(Boolean).join(" / ");
  return variant ? `${item.product_name} (${variant})` : item.product_name;
}

interface ArtworkScopeSelectProps {
  items: OrderArtworkItem[];
  scope: string;
  onScopeChange: (value: string) => void;
}

function ArtworkScopeSelect({ items, scope, onScopeChange }: ArtworkScopeSelectProps) {
  return (
    <div className="mt-3 w-full max-w-sm space-y-1">
      <label htmlFor="artwork-scope" className="text-xs font-medium text-muted-foreground">
        Escopo da arte
      </label>
      <Select value={scope} onValueChange={onScopeChange}>
        <SelectTrigger id="artwork-scope" aria-label="Escopo da arte">
          <SelectValue placeholder="Pedido inteiro" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={WHOLE_ORDER_SCOPE}>Pedido inteiro</SelectItem>
          {items.map(item => (
            <SelectItem key={item.id} value={item.id}>
              {describeScope(item.id, items)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="text-xs text-muted-foreground">
        A versão do item guarda a especificação daquele item no momento do envio.
      </p>
    </div>
  );
}

interface ArtworkUploadCardProps {
  items: OrderArtworkItem[];
  scope: string;
  onScopeChange: (value: string) => void;
  fileInputRef: RefObject<HTMLInputElement>;
  onFileSelected: (event: ChangeEvent<HTMLInputElement>) => void;
  isPending: boolean;
}

function ArtworkUploadCard({ items, scope, onScopeChange, fileInputRef, onFileSelected, isPending }: ArtworkUploadCardProps) {
  return (
    <Card className="border-sicoob-green/20 bg-gradient-to-br from-sicoob-green/5 to-background">
      <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-semibold text-foreground">Arte e piloto de produção</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Envie PDF ou imagem de até 20 MB. Cada envio cria uma nova versão auditável.
          </p>
          {items.length > 0 && <ArtworkScopeSelect items={items} scope={scope} onScopeChange={onScopeChange} />}
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={onFileSelected}
          aria-label="Selecionar arquivo de arte"
        />
        <Button type="button" className="shrink-0" onClick={() => fileInputRef.current?.click()} disabled={isPending}>
          {isPending ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
          {isPending ? 'Enviando...' : 'Enviar nova versão'}
        </Button>
      </CardContent>
    </Card>
  );
}

function ArtworkVersionChanges({ approval }: { approval: OrderPilotApproval }) {
  const comparison = compareArtworkVersions(
    { fileSha256: approval.previous_file_sha256, snapshot: approval.previous_personalization_snapshot },
    { fileSha256: approval.file_sha256, snapshot: approval.personalization_snapshot },
  );
  const notes = [
    ...(comparison.fileChanged ? ["Arquivo da arte trocado"] : []),
    ...comparison.changes,
  ];
  return (
    <div className="rounded-lg border bg-muted/40 p-4 text-sm">
      <p className="font-medium">O que mudou nesta versão</p>
      {notes.length === 0 ? (
        <p className="mt-1 text-muted-foreground">Mesmo arquivo e mesma especificação da versão anterior.</p>
      ) : (
        <ul className="mt-1 list-disc space-y-0.5 pl-5 text-muted-foreground">
          {notes.map(note => <li key={note}>{note}</li>)}
        </ul>
      )}
    </div>
  );
}

interface OrderPilotApprovalsTabProps {
  orderId: string;
}

export function OrderPilotApprovalsTab({ orderId }: OrderPilotApprovalsTabProps) {
  const { approvals, items, updateApprovalStatus, uploadArtwork, isLoading, error } = useOrderPilotApprovals(orderId);
  const [feedback, setFeedback] = useState("");
  const [scope, setScope] = useState<string>(WHOLE_ORDER_SCOPE);
  const fileInputRef = useRef<HTMLInputElement>(null);


  const handleArtworkUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    await uploadArtwork
      .mutateAsync({ file, itemId: scope === WHOLE_ORDER_SCOPE ? null : scope })
      .catch(() => undefined);
  };

  const handleAction = (id: string, status: 'approved' | 'rejected' | 'revision') => {
    if (status !== 'approved' && !feedback.trim()) {
      toast.error("Por favor, forneça um feedback para rejeição ou revisão.");
      return;
    }

    updateApprovalStatus.mutate({ id, status, feedback }, {
      onSuccess: () => setFeedback(""),
    });
  };

  const getStatusBadge = (status: string, isLatest: boolean) => {
    if (!isLatest && status === 'pending') return <Badge variant="secondary">Substituída</Badge>;
    switch (status) {
      case 'approved': return <Badge variant="success">Aprovado</Badge>;
      case 'rejected': return <Badge variant="destructive">Rejeitado</Badge>;
      case 'revision': return <Badge variant="warning">Revisão</Badge>;
      case 'invalidated': return <Badge variant="warning">Aprovação invalidada</Badge>;
      case 'pending': return <Badge variant="outline" className="animate-pulse">Aguardando</Badge>;
      default: return <Badge variant="outline">{status}</Badge>;
    }
  };

  if (isLoading) return <div className="p-8 text-center">Carregando aprovações...</div>;
  if (error) return (
    <div className="flex items-center justify-center gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-8 text-sm text-destructive">
      <AlertCircle className="h-5 w-5" /> Não foi possível carregar as versões de arte.
    </div>
  );

  return (
    <div className="space-y-6">
      <ArtworkUploadCard
        items={items ?? []}
        scope={scope}
        onScopeChange={setScope}
        fileInputRef={fileInputRef}
        onFileSelected={handleArtworkUpload}
        isPending={uploadArtwork.isPending}
      />
      {approvals?.length === 0 ? (
        <div className="p-12 text-center border-2 border-dashed rounded-lg text-muted-foreground">
          Nenhum piloto/mockup enviado para aprovação neste pedido.
        </div>
      ) : (
        approvals?.map((approval) => (
          <Card key={approval.id}>
            <CardHeader className="pb-4">
              <div className="flex justify-between items-center">
                <CardTitle className="text-lg flex items-center gap-2">
                  <ImageIcon className="h-5 w-5 text-muted-foreground" />
                  Arte / Piloto de Produção — versão {approval.version}
                  <Badge variant="outline" className="font-normal">
                    {describeScope(approval.sicoob_order_item_id, items ?? [])}
                  </Badge>
                </CardTitle>
                {getStatusBadge(approval.status, approval.is_latest)}
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="aspect-video bg-muted rounded-lg border flex items-center justify-center overflow-hidden">
                {approval.photo_url && !approval.file_path.toLowerCase().endsWith('.pdf') ? (
                  <img src={approval.photo_url} alt="Piloto" className="w-full h-full object-contain" />
                ) : approval.photo_url ? (
                  <Button asChild variant="outline">
                    <a href={approval.photo_url} target="_blank" rel="noreferrer">
                      <ExternalLink className="mr-2 h-4 w-4" /> Abrir arte em PDF
                    </a>
                  </Button>
                ) : (
                  <div className="text-muted-foreground flex flex-col items-center">
                    <ImageIcon className="h-12 w-12 mb-2 opacity-20" />
                    <span>Imagem não disponível</span>
                  </div>
                )}
              </div>

              {approval.status === 'pending' && approval.is_latest && (
                <div className="space-y-4 pt-4 border-t">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-sm font-medium">
                      <MessageSquare className="h-4 w-4" />
                      Feedback / Observações
                    </div>
                    <Textarea 
                      placeholder="Descreva observações para aprovação ou motivos da revisão/rejeição..."
                      value={feedback}
                      onChange={(e) => setFeedback(e.target.value)}
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button 
                      variant="success"
                      onClick={() => handleAction(approval.id, 'approved')}
                      disabled={updateApprovalStatus.isPending}
                    >
                      <CheckCircle className="mr-2 h-4 w-4" />
                      Aprovar Piloto
                    </Button>
                    <Button 
                      variant="orange"
                      onClick={() => handleAction(approval.id, 'revision')}
                      disabled={updateApprovalStatus.isPending}
                    >
                      <RefreshCw className="mr-2 h-4 w-4" />
                      Solicitar Revisão
                    </Button>
                    <Button 
                      variant="outline" 
                      className="text-destructive hover:bg-destructive/5"
                      onClick={() => handleAction(approval.id, 'rejected')}
                      disabled={updateApprovalStatus.isPending}
                    >
                      <XCircle className="mr-2 h-4 w-4" />
                      Rejeitar
                    </Button>
                  </div>
                </div>
              )}

              {approval.status === 'invalidated' && (
                <div role="alert" className="rounded-lg border border-warning/40 bg-warning/5 p-4 text-sm">
                  <p className="font-medium">{approval.invalidation_reason}</p>
                  <p className="mt-1 text-muted-foreground">Envie uma nova versão da arte para aprovação.</p>
                </div>
              )}

              {approval.has_previous && <ArtworkVersionChanges approval={approval} />}

              {approval.feedback && (
                <div className="p-4 bg-muted rounded-lg text-sm italic">
                  <strong>Último Feedback:</strong> {approval.feedback}
                </div>
              )}
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}
