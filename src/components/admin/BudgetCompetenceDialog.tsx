/**
 * PLB-43 - celula, botao e dialogo de encerramento da competencia da verba do PA.
 *
 * Fica fora de `AdminVerbasPage` para nao inflar a complexidade da pagina: tudo
 * o que depende de conciliacao tripla (documento fiscal, pagamento e
 * recebimento) mora aqui, e a pagina apenas posiciona a celula e o botao.
 */
import { useEffect, useState } from "react";
import { format } from "date-fns";
import { Lock, ShieldAlert, Unlock } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { askConfirm } from "@/stores/useConfirmDialogStore";
import {
  blockerLabel,
  blockerValueText,
  changeBudgetCompetence,
  competenceErrorMessage,
  loadBudgetCloseBlockers,
  type BudgetCloseBlocker,
  type CloseBlockersResult,
} from "@/services/sicoob/paBudgetCloseService";

export interface CompetenceBudget {
  pa_id: string;
  ano: number;
  mes: number;
  fechada_em: string | null;
  verba_total: number;
  postos_atendimento?: { nome: string | null; codigo: string | null } | null;
}

export function competencePeriod(budget: CompetenceBudget): string {
  return `${String(budget.mes).padStart(2, "0")}/${budget.ano}`;
}

export function BudgetCompetenceCell({ budget }: { budget: CompetenceBudget }) {
  if (!budget.fechada_em) {
    return (
      <Badge variant="outline" className="gap-1 w-fit">
        <Unlock className="h-3 w-3" />
        Aberta
      </Badge>
    );
  }

  return (
    <div className="flex flex-col gap-0.5">
      <Badge variant="secondary" className="gap-1 w-fit">
        <Lock className="h-3 w-3" />
        Fechada
      </Badge>
      <span className="text-[11px] text-muted-foreground">
        {format(new Date(budget.fechada_em), "dd/MM/yyyy")}
      </span>
    </div>
  );
}

export function BudgetCompetenceButton({
  budget,
  onOpen,
}: {
  budget: CompetenceBudget;
  onOpen: (budget: CompetenceBudget) => void;
}) {
  const fechada = Boolean(budget.fechada_em);
  const acao = fechada ? "Reabrir" : "Encerrar";
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={() => onOpen(budget)}
      aria-label={`${acao} competência ${competencePeriod(budget)}`}
    >
      {fechada ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
    </Button>
  );
}

function BlockerList({ blockers }: { blockers: BudgetCloseBlocker[] }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 font-medium text-amber-700">
        <ShieldAlert className="h-4 w-4" />
        {blockers.length} pendência(s) impedem o encerramento
      </div>
      <ul className="space-y-1">
        {blockers.map((blocker) => (
          <li key={blocker.motivo} className="flex justify-between gap-3 rounded border p-2">
            <span>{blockerLabel(blocker.motivo)}</span>
            <span className="whitespace-nowrap font-medium">{blockerValueText(blocker)}</span>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">
        Encerrar com divergência registra a decisão e mantém as pendências para auditoria.
      </p>
    </div>
  );
}

function ConciliationSummary({ result }: { result: CloseBlockersResult }) {
  if (!result.conciliacaoAtiva) {
    return (
      <p className="text-xs text-muted-foreground">
        A conciliação tripla ainda não está ativa neste banco; o encerramento considera apenas a verba.
      </p>
    );
  }
  if (result.blockers.length > 0) return <BlockerList blockers={result.blockers} />;
  return (
    <p className="text-green-700">
      Nenhuma pendência: os pedidos do mês têm documento fiscal, pagamento e recebimento conciliados.
    </p>
  );
}

interface BudgetCompetenceDialogProps {
  budget: CompetenceBudget | null;
  onClose: () => void;
  onChanged: () => void | Promise<void>;
}

function useCompetenceBlockers(budget: CompetenceBudget | null) {
  const [result, setResult] = useState<CloseBlockersResult | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    setResult(null);
    setLoadError(null);
    if (!budget || budget.fechada_em) return;

    let ativo = true;
    loadBudgetCloseBlockers(budget.pa_id, budget.ano, budget.mes)
      .then((data) => { if (ativo) setResult(data); })
      .catch((error: unknown) => {
        if (ativo) setLoadError(competenceErrorMessage(error, "Erro ao conferir a conciliação da competência"));
      });
    return () => { ativo = false; };
  }, [budget]);

  return { result, loadError };
}

function useCompetenceAction(
  budget: CompetenceBudget | null,
  onClose: () => void,
  onChanged: () => void | Promise<void>,
) {
  const [busy, setBusy] = useState(false);

  const aplicar = async (fechar: boolean, ignorarDivergencias: boolean, justificativa?: string) => {
    if (!budget) return;
    try {
      setBusy(true);
      await changeBudgetCompetence({
        paId: budget.pa_id,
        ano: budget.ano,
        mes: budget.mes,
        fechar,
        ignorarDivergencias,
        motivo: justificativa,
      });
      toast.success(fechar ? "Competência encerrada" : "Competência reaberta");
      await onChanged();
      onClose();
    } catch (error) {
      toast.error(competenceErrorMessage(
        error,
        fechar ? "Erro ao encerrar competência" : "Erro ao reabrir competência",
      ));
    } finally {
      setBusy(false);
    }
  };

  const reabrir = async () => {
    if (!budget) return;
    const confirmado = await askConfirm({
      title: "Reabrir competência?",
      description: `A competência ${competencePeriod(budget)} de ${budget.postos_atendimento?.nome ?? "PA"} volta a aceitar lançamentos.`,
      confirmLabel: "Reabrir",
    });
    if (confirmado) await aplicar(false, false);
  };

  return {
    busy,
    reabrir,
    encerrar: (ignorarDivergencias: boolean, justificativa: string) =>
      aplicar(true, ignorarDivergencias, justificativa),
  };
}

function CompetenceDialogBody({
  budget,
  result,
  loadError,
  motivo,
  onMotivo,
}: {
  budget: CompetenceBudget;
  result: CloseBlockersResult | null;
  loadError: string | null;
  motivo: string;
  onMotivo: (valor: string) => void;
}) {
  const sobrepondo =
    !budget.fechada_em && result?.conciliacaoAtiva === true && (result?.blockers.length ?? 0) > 0;
  return (
    <div className="space-y-3 text-sm">
      <p className="text-muted-foreground">
        {budget.postos_atendimento?.nome ?? "PA"} · verba de R$ {budget.verba_total.toLocaleString()}
      </p>
      {budget.fechada_em ? <FechadaNotice /> : <AbertaNotice result={result} loadError={loadError} />}
      {sobrepondo && (
        <div className="space-y-1.5">
          <Label htmlFor="motivo-sobreposicao">Justificativa da sobreposição *</Label>
          <Textarea
            id="motivo-sobreposicao"
            value={motivo}
            onChange={(event) => onMotivo(event.target.value)}
            placeholder="Por que o mês pode ser encerrado mesmo com a conciliação pendente?"
            rows={3}
            maxLength={500}
          />
          <p className="text-xs text-muted-foreground">
            Fica registrada na auditoria junto com os bloqueios ignorados.
          </p>
        </div>
      )}
    </div>
  );
}

function FechadaNotice() {
  return <p>Esta competência está fechada. Reabrir volta a aceitar lançamentos e reservas de verba.</p>;
}

function AbertaNotice({ result, loadError }: { result: CloseBlockersResult | null; loadError: string | null }) {
  if (loadError) return <p className="text-destructive">{loadError}</p>;
  if (!result) return <p className="text-muted-foreground">Conferindo conciliação dos pedidos…</p>;
  return <ConciliationSummary result={result} />;
}

function CompetenceDialogFooter({
  fechada,
  busy,
  podeEncerrarLimpo,
  motivoValido,
  onCancel,
  onReopen,
  onClose,
}: {
  fechada: boolean;
  busy: boolean;
  podeEncerrarLimpo: boolean;
  motivoValido: boolean;
  onCancel: () => void;
  onReopen: () => void;
  onClose: (ignorarDivergencias: boolean) => void;
}) {
  return (
    <DialogFooter>
      <Button variant="outline" onClick={onCancel} disabled={busy}>Cancelar</Button>
      {fechada ? (
        <Button onClick={onReopen} disabled={busy}>{busy ? "Reabrindo…" : "Reabrir competência"}</Button>
      ) : (
        <Button
          variant={podeEncerrarLimpo ? "default" : "destructive"}
          onClick={() => onClose(!podeEncerrarLimpo)}
          disabled={busy || (!podeEncerrarLimpo && !motivoValido)}
        >
          {busy ? "Encerrando…" : podeEncerrarLimpo ? "Encerrar competência" : "Encerrar com divergência"}
        </Button>
      )}
    </DialogFooter>
  );
}

export function BudgetCompetenceDialog({ budget, onClose, onChanged }: BudgetCompetenceDialogProps) {
  const { result, loadError } = useCompetenceBlockers(budget);
  const { busy, reabrir, encerrar } = useCompetenceAction(budget, onClose, onChanged);
  // PLA-T088: a sobreposicao de divergencia so acontece com justificativa escrita.
  const [motivo, setMotivo] = useState("");
  if (!budget) return null;

  const podeEncerrarLimpo = Boolean(result?.conciliacaoAtiva) && result?.blockers.length === 0;

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Competência {competencePeriod(budget)}</DialogTitle>
        </DialogHeader>
        <CompetenceDialogBody
          budget={budget}
          result={result}
          loadError={loadError}
          motivo={motivo}
          onMotivo={setMotivo}
        />
        <CompetenceDialogFooter
          fechada={Boolean(budget.fechada_em)}
          busy={busy}
          podeEncerrarLimpo={podeEncerrarLimpo}
          motivoValido={motivo.trim().length > 0}
          onCancel={onClose}
          onReopen={reabrir}
          onClose={(ignorar) => encerrar(ignorar, motivo)}
        />
      </DialogContent>
    </Dialog>
  );
}
