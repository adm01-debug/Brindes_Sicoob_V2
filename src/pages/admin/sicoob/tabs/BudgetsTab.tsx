import { useState, type FormEvent } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Filter, AlertCircle, ShieldAlert, Lock, Unlock, Scale, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useAuth } from "@/contexts/AuthContext";
import { isFechamentoBloqueado, rotuloBloqueio, type BudgetCloseBlocker } from "@/lib/sicoob/budgetCloseBlockers";
import { sicoobBudgetService } from "@/services/sicoob/budgetService";
import {
  loadBudgetReconciliation,
  reconcileDiff,
  type BudgetReconcileRow,
} from "@/services/sicoob/paBudgetCloseService";
import { cooperativaCeilingQueryKey } from "@/services/sicoob/cooperativaBudgetService";
import type { TablesInsert } from "@/integrations/supabase/types";

const getErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Erro desconhecido";

interface CompetenciaPedido {
  paId: string;
  ano: number;
  mes: number;
  fechar: boolean;
  ignorarDivergencias?: boolean;
}

/** Erro de fechamento barrado pela conciliacao tripla (PLB-43), com os motivos. */
class FechamentoBloqueadoError extends Error {
  constructor(readonly motivos: BudgetCloseBlocker[]) {
    super("Competencia com divergencia de conciliacao");
  }
}

interface TotaisDaVerba {
  alocado: number;
  reservado: number;
  comprometido: number;
  consumido: number;
  saldo: number;
  percentual: number;
}

/**
 * Residuo de centavo: com reservas e consumo somando o alocado, o saldo pode
 * sair como -0,005 e o formatador imprimir "-R$ 0,00".
 */
function normalizarResiduo(valor: number) {
  return Math.abs(valor) < 0.005 ? 0 : valor;
}

/**
 * Saldo livre = planejado - reservado - comprometido - consumido.
 * Reservado e comprometido nao sao gastos, mas ja estao presos a pedidos:
 * ignora-los liberaria a mesma verba duas vezes para novas alocacoes.
 */
export function calcularTotais(b: {
  verba_planejada?: number | null;
  verba_total?: number | null;
  verba_reservada?: number | null;
  verba_comprometida?: number | null;
  verba_consumida?: number | null;
}): TotaisDaVerba {
  const alocado = b.verba_planejada || b.verba_total || 0;
  const reservado = b.verba_reservada || 0;
  const comprometido = b.verba_comprometida || 0;
  const consumido = b.verba_consumida || 0;
  return {
    alocado,
    reservado,
    comprometido,
    consumido,
    saldo: normalizarResiduo(alocado - reservado - comprometido - consumido),
    percentual: alocado > 0 ? ((consumido + reservado + comprometido) / alocado) * 100 : 0,
  };
}

const ESTADO_LABELS: Record<string, string> = {
  reservado: "Reservado",
  comprometido: "Comprometido",
  consumido: "Consumido",
};

function ConciliacaoCorpo({
  competencia,
  formatarValor,
}: {
  competencia: { paId: string; ano: number; mes: number };
  formatarValor: (valor: number) => string;
}) {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["pa_budget_reconcile", competencia.paId, competencia.ano, competencia.mes],
    queryFn: () => loadBudgetReconciliation(competencia.paId, competencia.ano, competencia.mes),
  });

  if (isLoading) {
    return <p className="text-sm text-muted-foreground py-6 text-center">Carregando conciliação...</p>;
  }
  if (isError) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>Não foi possível carregar a conciliação</AlertTitle>
        <AlertDescription>{getErrorMessage(error)}</AlertDescription>
      </Alert>
    );
  }
  if (data && !data.conciliacaoAtiva) {
    return (
      <Alert>
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>Conciliação ainda não está ativa no banco</AlertTitle>
        <AlertDescription>
          A função de conciliação não existe neste ambiente. Os saldos da tela seguem o total da
          verba.
        </AlertDescription>
      </Alert>
    );
  }
  return <ConciliacaoTabela linhas={data?.rows ?? []} formatarValor={formatarValor} />;
}

function DivergenciaDaVerba({
  linha,
  formatarValor,
}: {
  linha: BudgetReconcileRow;
  formatarValor: (valor: number) => string;
}) {
  const diferencas = reconcileDiff(linha);
  if (diferencas.length === 0) {
    return <span className="text-xs text-muted-foreground">Sem divergência</span>;
  }
  return (
    <div className="space-y-1">
      {diferencas.map((diferenca) => (
        <div key={diferenca.estado} className="text-xs">
          <span className="font-medium">{ESTADO_LABELS[diferenca.estado]}:</span>{" "}
          {formatarValor(diferenca.agregado)} na verba × {formatarValor(diferenca.livro)} no livro (
          {diferenca.diferenca > 0 ? "+" : ""}
          {formatarValor(diferenca.diferenca)})
        </div>
      ))}
    </div>
  );
}

function ConciliacaoTabela({
  linhas,
  formatarValor,
}: {
  linhas: BudgetReconcileRow[];
  formatarValor: (valor: number) => string;
}) {
  if (linhas.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-6 text-center">
        Nenhuma verba encontrada para esta competência.
      </p>
    );
  }
  const divergentes = linhas.filter((linha) => linha.divergente).length;
  return (
    <div className="space-y-4">
      <Alert variant={divergentes > 0 ? "destructive" : "default"}>
        {divergentes > 0 ? <ShieldAlert className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
        <AlertTitle>
          {divergentes > 0 ? `${divergentes} verba(s) divergente(s)` : "Livro e verba batem"}
        </AlertTitle>
        <AlertDescription>
          {divergentes > 0
            ? "Reconcilie os lançamentos antes de fechar a competência."
            : "Reservado, comprometido e consumido conferem com o livro de eventos."}
        </AlertDescription>
      </Alert>

      <div className="border rounded-md">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Verba</TableHead>
              <TableHead>Planejado</TableHead>
              <TableHead>Lançamentos</TableHead>
              <TableHead>Divergência</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {linhas.map((linha) => (
              <TableRow key={linha.paBudgetId}>
                <TableCell className="font-mono text-xs">{linha.paBudgetId.slice(0, 8)}</TableCell>
                <TableCell>{formatarValor(linha.planejado)}</TableCell>
                <TableCell>
                  {formatarValor(
                    linha.reservadoAgregado + linha.comprometidoAgregado + linha.consumidoAgregado,
                  )}
                </TableCell>
                <TableCell>
                  <DivergenciaDaVerba linha={linha} formatarValor={formatarValor} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function ConciliacaoDialog({
  competencia,
  aoFechar,
  formatarValor,
}: {
  competencia: { paId: string; ano: number; mes: number } | null;
  aoFechar: () => void;
  formatarValor: (valor: number) => string;
}) {
  const periodo = competencia
    ? `${String(competencia.mes).padStart(2, "0")}/${competencia.ano}`
    : "";
  return (
    <Dialog
      open={competencia !== null}
      onOpenChange={(aberto) => {
        if (!aberto) aoFechar();
      }}
    >
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Conciliação da competência {periodo}</DialogTitle>
          <DialogDescription>
            Confere o total gravado na verba com a soma do livro de lançamentos. Divergência aqui
            significa que o saldo mostrado não é o saldo real.
          </DialogDescription>
        </DialogHeader>
        {competencia && (
          <ConciliacaoCorpo competencia={competencia} formatarValor={formatarValor} />
        )}
        <DialogFooter>
          <Button variant="outline" onClick={aoFechar}>
            Fechar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SeloDeCompetencia({
  fechadaEm,
  pendente,
  podeAlternar,
  aoAlternar,
  aoConciliar,
}: {
  fechadaEm: string | null;
  pendente: boolean;
  podeAlternar: boolean;
  aoAlternar: () => void;
  aoConciliar: () => void;
}) {
  const fechada = fechadaEm !== null;
  const rotulo = fechada
    ? `Fechada em ${new Date(fechadaEm).toLocaleDateString("pt-BR")}`
    : "Aberta para lançamentos";
  return (
    <div className="flex items-center gap-2">
      <span className={fechada ? "text-xs font-medium" : "text-xs text-muted-foreground"}>{rotulo}</span>
      <Button
        variant="ghost"
        size="sm"
        className="h-7 px-2"
        title="Conciliar verba com o livro de lancamentos"
        onClick={aoConciliar}
      >
        <Scale className="h-3.5 w-3.5" />
      </Button>
      {podeAlternar && (
        <Button
          variant="ghost"
          size="sm"
          className="h-7 px-2"
          disabled={pendente}
          title={fechada ? "Reabrir competência" : "Fechar competência"}
          onClick={aoAlternar}
        >
          {fechada ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
        </Button>
      )}
    </div>
  );
}

function FechamentoBloqueadoDialog({
  bloqueio,
  pendente,
  formatarValor,
  aoCancelar,
  aoConfirmar,
}: {
  bloqueio: { pedido: CompetenciaPedido; motivos: BudgetCloseBlocker[] } | null;
  pendente: boolean;
  formatarValor: (valor: number) => string;
  aoCancelar: () => void;
  aoConfirmar: () => void;
}) {
  const competencia = bloqueio
    ? `${String(bloqueio.pedido.mes).padStart(2, "0")}/${bloqueio.pedido.ano}`
    : "";

  return (
    <Dialog
      open={bloqueio !== null}
      onOpenChange={(aberto) => {
        if (!aberto) aoCancelar();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Competência com divergência de conciliação</DialogTitle>
          <DialogDescription>
            A competência {competencia} tem pendência entre proposta, entrega e documento financeiro.
            Encerrar assim esconde prejuízo: confira os pedidos antes.
          </DialogDescription>
        </DialogHeader>
        <ul className="space-y-2 text-sm">
          {bloqueio?.motivos.map((motivo) => (
            <li key={motivo.motivo} className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
              <span>
                {rotuloBloqueio(motivo.motivo)} — {motivo.pedidos} pedido(s),{" "}
                {formatarValor(motivo.valor)}
              </span>
            </li>
          ))}
        </ul>
        <DialogFooter>
          <Button variant="outline" onClick={aoCancelar}>
            Cancelar
          </Button>
          <Button variant="destructive" disabled={pendente} onClick={aoConfirmar}>
            {pendente ? "Encerrando..." : "Encerrar mesmo assim"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export const BudgetsTab = () => {
  const { isSupervisorOrAbove } = useAuth();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [bloqueio, setBloqueio] = useState<{
    pedido: CompetenciaPedido;
    motivos: BudgetCloseBlocker[];
  } | null>(null);
  const [conciliacao, setConciliacao] = useState<{ paId: string; ano: number; mes: number } | null>(null);
  const queryClient = useQueryClient();

  const { data: budgets, isLoading: budgetsLoading } = useQuery({
    queryKey: ["pa_budgets"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pa_budgets")
        .select(`
          *,
          pa:postos_atendimento(
            nome,
            codigo,
            cooperativa:cooperativas(nome, codigo)
          )
        `)
        .order("ano", { ascending: false })
        .order("mes", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: pas } = useQuery({
    queryKey: ["postos_atendimento"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("postos_atendimento")
        .select("*, cooperativa:cooperativas(nome, codigo)")
        .order("nome");
      if (error) throw error;
      return data;
    },
  });

  const createMutation = useMutation({
    mutationFn: async (newBudget: TablesInsert<"pa_budgets">) => {
      // Mesma RPC da tela de verbas: bloqueia o PA antes da verba para nao
      // cruzar com a exclusao em cascata de um PA (deadlock 40P01).
      const { data, error } = await supabase.rpc("salvar_verba_pa", {
        p_pa_id: newBudget.pa_id,
        p_ano: newBudget.ano ?? new Date().getFullYear(),
        p_mes: newBudget.mes ?? new Date().getMonth() + 1,
        p_verba_total: newBudget.verba_total ?? 0,
        p_limite_alcada: newBudget.limite_alcada ?? null,
        p_observacoes: newBudget.observacoes ?? null,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pa_budgets"] });
      // O teto da cooperativa e carregado em outra familia de cache e aparece na
      // mesma tela (GestorBudgetsPage): sem esta invalidacao o "Disponivel"
      // continua mostrando o saldo de antes da alocacao.
      queryClient.invalidateQueries({ queryKey: cooperativaCeilingQueryKey() });
      toast.success("Verba definida com sucesso");
      setIsCreateOpen(false);
    },
    onError: (error: unknown) => {
      toast.error(`Erro: ${getErrorMessage(error)}`);
    },
  });

  // Fechar/reabrir competencia. O banco recusa lancamento de verba em competencia
  // fechada (tg_pa_budget_entries_competencia_aberta), entao a virada de mes
  // depende deste controle para travar a competencia anterior. Desde a PLB-43 o
  // banco tambem recusa fechar competencia com divergencia de conciliacao tripla;
  // o gestor pode sobrepor de forma auditada (ignorarDivergencias).
  const competenciaMutation = useMutation({
    mutationFn: async (pedido: CompetenciaPedido) => {
      const { data, error } = await supabase.rpc("pa_budget_close_competence", {
        p_pa_id: pedido.paId,
        p_ano: pedido.ano,
        p_mes: pedido.mes,
        p_fechar: pedido.fechar,
        p_ignorar_divergencias: pedido.ignorarDivergencias ?? false,
      });
      if (error) {
        if (pedido.fechar && !pedido.ignorarDivergencias && isFechamentoBloqueado(error)) {
          const motivos = await sicoobBudgetService.listCloseBlockers(pedido.paId, {
            year: pedido.ano,
            month: pedido.mes,
          });
          throw new FechamentoBloqueadoError(motivos);
        }
        throw error;
      }
      return data;
    },
    onSuccess: (_data, pedido) => {
      queryClient.invalidateQueries({ queryKey: ["pa_budgets"] });
      toast.success(
        pedido.fechar
          ? `Competencia ${String(pedido.mes).padStart(2, "0")}/${pedido.ano} fechada`
          : `Competencia ${String(pedido.mes).padStart(2, "0")}/${pedido.ano} reaberta`,
      );
    },
    onError: (error: unknown, pedido) => {
      if (error instanceof FechamentoBloqueadoError) {
        setBloqueio({ pedido, motivos: error.motivos });
        return;
      }
      toast.error(`Erro: ${getErrorMessage(error)}`);
    },
  });

  const handleCreate = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setValidationError(null);
    const formData = new FormData(e.currentTarget);
    const amount = parseFloat(formData.get("amount") as string);
    const alcada = parseFloat(formData.get("alcada") as string);
    const year = parseInt(formData.get("year") as string);
    const month = parseInt(formData.get("month") as string);

    if (amount <= 0) {
      setValidationError("O valor da verba deve ser maior que zero");
      return;
    }

    if (alcada < 0) {
      setValidationError("O limite de alçada não pode ser negativo");
      return;
    }

    if (alcada > amount) {
      setValidationError("O limite de alçada não pode ser maior que a verba total");
      return;
    }

    if (year < 2000 || year > 2100) {
      setValidationError("Ano inválido (deve ser entre 2000 e 2100)");
      return;
    }

    createMutation.mutate({
      pa_id: formData.get("pa_id") as string,
      mes: month,
      ano: year,
      verba_total: amount,
      limite_alcada: alcada || 0,
    });
  };

  const handleOpenChange = (open: boolean) => {
    setIsCreateOpen(open);
    if (!open) setValidationError(null);
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value);
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="gap-2">
            <Filter className="h-4 w-4" />
            Filtros
          </Button>
        </div>
        
        {isSupervisorOrAbove ? (
          <Dialog open={isCreateOpen} onOpenChange={handleOpenChange}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                Alocar Verba
              </Button>
            </DialogTrigger>
            <DialogContent>
              <form onSubmit={handleCreate}>
                <DialogHeader>
                  <DialogTitle>Alocar Verba para PA</DialogTitle>
                  <DialogDescription>
                    Defina o limite de compras mensal para um Posto de Atendimento.
                  </DialogDescription>
                </DialogHeader>

                {validationError && (
                  <Alert variant="destructive" className="my-2">
                    <AlertCircle className="h-4 w-4" />
                    <AlertTitle>Erro de Validação</AlertTitle>
                    <AlertDescription>{validationError}</AlertDescription>
                  </Alert>
                )}
                <div className="grid gap-4 py-4">
                  <div className="space-y-2">
                    <label>Posto de Atendimento (PA)</label>
                    <Select name="pa_id" required>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione o PA" />
                      </SelectTrigger>
                      <SelectContent>
                        {pas?.map((pa) => (
                          <SelectItem key={pa.id} value={pa.id}>
                            {pa.cooperativa?.codigo} - {pa.nome} ({pa.codigo})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label>Mês</label>
                      <Select name="month" defaultValue={new Date().getMonth() + 1 + ""}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Array.from({ length: 12 }, (_, i) => (
                            <SelectItem key={i + 1} value={i + 1 + ""}>
                              {new Date(0, i).toLocaleString("pt-BR", { month: "long" })}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <label>Ano</label>
                      <Input
                        name="year"
                        type="number"
                        defaultValue={new Date().getFullYear()}
                        required
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label>Valor da Verba (R$)</label>
                    <Input
                      name="amount"
                      type="number"
                      step="0.01"
                      placeholder="0,00"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <label>Limite de Alçada p/ Pedido (R$)</label>
                    <Input
                      name="alcada"
                      type="number"
                      step="0.01"
                      placeholder="0,00"
                      required
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button type="submit" disabled={createMutation.isPending}>
                    {createMutation.isPending ? "Alocando..." : "Confirmar Alocação"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        ) : (
          <div className="flex items-center gap-2 text-sm text-muted-foreground bg-muted/50 px-3 py-1 rounded-md border">
            <ShieldAlert className="h-4 w-4" />
            Sem permissão para alocar verbas
          </div>
        )}
      </div>

      <div className="border rounded-md">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Singular / PA</TableHead>
              <TableHead>Período</TableHead>
              <TableHead>Alocado</TableHead>
              <TableHead>Utilizado</TableHead>
              <TableHead>Reservado / comprometido</TableHead>
              <TableHead>Saldo</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Competência</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {budgetsLoading ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8">
                  Carregando...
                </TableCell>
              </TableRow>
            ) : budgets?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8">
                  Nenhuma verba definida.
                </TableCell>
              </TableRow>
            ) : (
              budgets?.map((b) => {
                const { alocado, reservado, comprometido, consumido, saldo: balance, percentual: percentage } = calcularTotais(b);
                return (
                  <TableRow key={b.id}>
                    <TableCell>
                      <div className="text-xs text-muted-foreground">
                        {b.pa?.cooperativa?.nome}
                      </div>
                      <div className="font-medium">{b.pa?.nome}</div>
                    </TableCell>
                    <TableCell>
                      {new Date(0, b.mes - 1).toLocaleString("pt-BR", {
                        month: "short",
                      })}{" "}
                      / {b.ano}
                    </TableCell>
                    <TableCell>{formatCurrency(alocado)}</TableCell>
                    <TableCell className="text-destructive">
                      {formatCurrency(consumido)}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatCurrency(reservado + comprometido)}
                    </TableCell>
                    <TableCell className="font-bold">
                      {formatCurrency(balance)}
                    </TableCell>
                    <TableCell>
                      <div className="w-24 h-2 bg-secondary rounded-full overflow-hidden">
                        <div
                          className={`h-full ${
                            percentage > 90
                              ? "bg-destructive"
                              : percentage > 70
                              ? "bg-warning"
                              : "bg-primary"
                          }`}
                          style={{ width: `${Math.min(percentage, 100)}%` }}
                        />
                      </div>
                    </TableCell>
                    <TableCell>
                      <SeloDeCompetencia
                        fechadaEm={b.fechada_em ?? null}
                        pendente={competenciaMutation.isPending}
                        podeAlternar={isSupervisorOrAbove}
                        aoAlternar={() =>
                          competenciaMutation.mutate({
                            paId: b.pa_id,
                            ano: b.ano,
                            mes: b.mes,
                            fechar: !b.fechada_em,
                          })
                        }
                        aoConciliar={() => setConciliacao({ paId: b.pa_id, ano: b.ano, mes: b.mes })}
                      />
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <ConciliacaoDialog
        competencia={conciliacao}
        aoFechar={() => setConciliacao(null)}
        formatarValor={formatCurrency}
      />

      <FechamentoBloqueadoDialog
        bloqueio={bloqueio}
        pendente={competenciaMutation.isPending}
        formatarValor={formatCurrency}
        aoCancelar={() => setBloqueio(null)}
        aoConfirmar={() => {
          if (!bloqueio) return;
          competenciaMutation.mutate({ ...bloqueio.pedido, ignorarDivergencias: true });
          setBloqueio(null);
        }}
      />
    </div>
  );
};
