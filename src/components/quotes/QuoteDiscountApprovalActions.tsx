import { useState } from "react";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useRBAC } from "@/hooks/useRBAC";
import { useDiscountApproval, type DiscountApprovalRequest } from "@/hooks/useDiscountApproval";
import { toast } from "sonner";

/**
 * Quem tem alcada para responder a solicitacao de desconto na propria tela do orcamento.
 * A autoridade real e a RPC `respond_discount_approval_atomic` (`can_manage_quote_scope`:
 * admin, dev, manager e supervisor dentro do escopo). Este gate de UI e o helper semantico
 * equivalente no front e nunca e mais amplo que o do banco.
 */
export function useCanRespondDiscountApproval(): boolean {
  const { isSupervisorOrAbove } = useRBAC();
  return isSupervisorOrAbove;
}

interface Props {
  request: DiscountApprovalRequest;
  onResponded?: () => void;
}

function RejectDialog({ open, setOpen, notes, setNotes, processing, onConfirm }: {
  open: boolean; setOpen: (open: boolean) => void; notes: string; setNotes: (value: string) => void;
  processing: boolean; onConfirm: () => void;
}) {
  return <Dialog open={open} onOpenChange={setOpen}><DialogContent className="sm:max-w-md"><DialogHeader>
    <DialogTitle className="flex items-center gap-2 text-destructive"><XCircle className="h-5 w-5" />Reprovar desconto</DialogTitle>
    <DialogDescription>Explique ao vendedor por que o desconto nao foi autorizado e o que ele deve ajustar.</DialogDescription>
  </DialogHeader><div className="py-4"><Label htmlFor="discount-reject-reason" className="text-sm font-semibold mb-2 block">Motivo da reprovacao</Label>
    <Textarea id="discount-reject-reason" placeholder="Ex: margem muito baixa para este cliente, reduza o desconto para no maximo 10%..."
      value={notes} onChange={(event) => setNotes(event.target.value)} rows={4} className="resize-none" autoFocus />
  </div><DialogFooter className="gap-2 sm:gap-0"><Button variant="ghost" onClick={() => setOpen(false)} disabled={processing}>Cancelar</Button>
    <Button variant="destructive" className="gap-2" onClick={onConfirm} disabled={processing || !notes.trim()} data-testid="discount-reject-confirm">
      {processing ? <Loader2 className="h-4 w-4 animate-spin" /> : <XCircle className="h-4 w-4" />}Confirmar reprovacao</Button>
  </DialogFooter></DialogContent></Dialog>;
}

function useRespondController({ request, onResponded }: Props) {
  const { respondToApproval } = useDiscountApproval();
  const [processing, setProcessing] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [notes, setNotes] = useState("");

  const approve = async () => {
    setProcessing(true);
    try {
      if (await respondToApproval(request.id, true)) onResponded?.();
    } finally { setProcessing(false); }
  };

  const reject = async () => {
    if (!notes.trim()) { toast.error("Informe o motivo da reprovacao"); return; }
    setProcessing(true);
    try {
      if (await respondToApproval(request.id, false, notes)) { setRejectOpen(false); onResponded?.(); }
    } finally { setProcessing(false); }
  };

  const openReject = () => { setNotes(""); setRejectOpen(true); };
  return { processing, rejectOpen, setRejectOpen, notes, setNotes, approve, reject, openReject };
}

/**
 * Botoes Aprovar/Reprovar do desconto acima da alcada, na tela do orcamento.
 * Restaura a acao em contexto que a PR #499 removeu junto com a tela antiga
 * (`QuoteManagerApprovalBanner`): desde 14/10/2026 so a fila admin tinha os botoes,
 * embora o banco autorize gestor e supervisor do escopo.
 */
export function QuoteDiscountApprovalActions({ request, onResponded }: Props) {
  const controller = useRespondController({ request, onResponded });
  return <div className="flex items-center gap-2 shrink-0">
    <Button variant="outline" size="sm" className="h-9 gap-2 border-amber-500/40 text-amber-600 hover:bg-amber-500/10"
      onClick={controller.openReject} disabled={controller.processing} data-testid="discount-reject">
      <XCircle className="h-4 w-4" />Reprovar</Button>
    <Button size="sm" className="h-9 gap-2 bg-amber-600 hover:bg-amber-700 text-white"
      onClick={controller.approve} disabled={controller.processing} data-testid="discount-approve">
      {controller.processing ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}Aprovar desconto</Button>
    <RejectDialog open={controller.rejectOpen} setOpen={controller.setRejectOpen} notes={controller.notes}
      setNotes={controller.setNotes} processing={controller.processing} onConfirm={controller.reject} />
  </div>;
}
