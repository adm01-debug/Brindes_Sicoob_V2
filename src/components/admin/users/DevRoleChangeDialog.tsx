/**
 * DB-31: diálogo do fluxo dedicado de papel Dev.
 *
 * Promover ou rebaixar Dev não passa pela troca comum de papel: exige
 * justificativa registrada e confirmação dupla (senha + segundo fator) via
 * token de step-up. Este diálogo coleta a justificativa; o step-up é aberto
 * em seguida por `useDevChallenge`.
 */
import { useEffect, useState } from "react";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Code2, ShieldAlert } from "lucide-react";
import { type UserWithRole } from "./types";

interface DevRoleChangeDialogProps {
  user: UserWithRole | null;
  flow: "promote_dev" | "demote_dev";
  onClose: () => void;
  onConfirm: (userId: string, reason: string) => Promise<void>;
}

const MOTIVO_MINIMO = 10;

export function DevRoleChangeDialog({ user, flow, onClose, onConfirm }: DevRoleChangeDialogProps) {
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setReason("");
      setError(null);
      setSubmitting(false);
    }
  }, [user]);

  const promovendo = flow === "promote_dev";

  const handleConfirm = async () => {
    if (!user) return;
    if (reason.trim().length < MOTIVO_MINIMO) {
      setError(`Justificativa deve ter pelo menos ${MOTIVO_MINIMO} caracteres`);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm(user.user_id, reason.trim());
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao alterar papel Dev");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={!!user} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {promovendo
              ? <Code2 className="h-5 w-5 text-purple-600" />
              : <ShieldAlert className="h-5 w-5 text-amber-500" />}
            {promovendo ? "Promover a Dev" : "Rebaixar de Dev"}
          </DialogTitle>
          <DialogDescription>
            {promovendo
              ? "Dev tem acesso total ao ecossistema, incluindo área técnica e operações irreversíveis. A promoção exige justificativa e confirmação dupla (senha + segundo fator)."
              : "A pessoa perde o acesso total e volta a supervisor. Exige justificativa e confirmação dupla."}
          </DialogDescription>
        </DialogHeader>

        {user && (
          <div className="rounded-lg border bg-muted/30 p-3 text-sm">
            <div className="font-medium">{user.full_name || "Sem nome"}</div>
            <div className="text-xs text-muted-foreground">{user.email}</div>
          </div>
        )}

        <div className="space-y-1">
          <Label htmlFor="dev-reason">Motivo da alteração *</Label>
          <Textarea
            id="dev-reason"
            placeholder="Ex.: assumiu a operação técnica do ecossistema…"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
            rows={3}
            disabled={submitting}
          />
          <p className="text-xs text-muted-foreground">{reason.trim().length}/500 — registrado na auditoria.</p>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertTitle>Não foi possível concluir</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancelar
          </Button>
          <Button onClick={handleConfirm} disabled={submitting}>
            Continuar para confirmação
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
