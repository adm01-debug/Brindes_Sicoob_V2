// import { MainLayout } from "@/components/layout/MainLayout";
import { PageSEO } from '@/components/seo/PageSEO';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { sicoobApprovalService, type ApprovalAuthority } from '@/services/sicoob/approvalService';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { ExportButton } from '@/components/admin/connections/ExportButton';
import { Badge } from '@/components/ui/badge';
import { formatCurrency } from '@/lib/format';
import { format } from 'date-fns';
import { useState } from 'react';
import { Check, X, Clock, AlertTriangle, Eye, ArrowLeft, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Link, useNavigate } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { askConfirm } from '@/stores/useConfirmDialogStore';
import { Checkbox } from '@/components/ui/checkbox';
import { LimitIncreaseApprovalsCard } from '@/components/sicoob/LimitIncreaseApprovalsCard';
import { ManagerNotificationChannelsCard } from '@/components/sicoob/ManagerNotificationChannelsCard';

const usesDelegatedAuthority = (approval: {
  approve: { source: string };
  reject: { source: string };
}) => [approval.approve.source, approval.reject.source].includes('delegated');

const historyBadgeClass = (aprovada: boolean) =>
  aprovada
    ? 'gap-1 border-sicoob-green/30 bg-sicoob-green/5 text-sicoob-green-dark'
    : 'gap-1 border-destructive/20 bg-destructive/5 text-destructive';

const decisionIsDisabled = (canDecide: boolean, mutationPending: boolean) =>
  !canDecide || mutationPending;

type BatchableApproval = {
  id: string;
  order_id: string;
  approval_authority: { approve: ApprovalAuthority };
};

/**
 * VAR-068: aprovação em lote na fila do gestor. A seleção nunca amplia poder:
 * `approve_sicoob_order` revalida autoridade, valor e delegação pedido a pedido,
 * e um pedido recusado pelo banco não interrompe os demais.
 */
function useApprovalBatch(approvals: BatchableApproval[] | undefined, onChanged: () => void) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const selecionaveis = (approvals ?? []).filter(
    (req) => req.approval_authority.approve.can_decide,
  );
  const selecionados = selecionaveis.filter((req) => selectedIds.includes(req.id));

  const toggleOne = (id: string, checked: boolean) =>
    setSelectedIds((prev) =>
      checked ? [...new Set([...prev, id])] : prev.filter((current) => current !== id),
    );
  const toggleAll = (checked: boolean) =>
    setSelectedIds(checked ? selecionaveis.map((req) => req.id) : []);

  const batchMutation = useMutation({
    mutationFn: (items: Array<{ requestId: string; orderId: string }>) =>
      sicoobApprovalService.approveOrdersInBatch(items),
    onSuccess: (resultado) => {
      if (resultado.approved > 0) toast.success(`${resultado.approved} pedido(s) aprovado(s).`);
      if (resultado.failures.length > 0) {
        toast.error(`${resultado.failures.length} pedido(s) não foram aprovados.`, {
          description: resultado.failures.map((f) => f.message).join(' · '),
        });
      }
      setSelectedIds([]);
      onChanged();
    },
    onError: (error) => {
      console.error('Error approving batch:', error);
      toast.error('Erro ao aprovar o lote de pedidos.');
    },
  });

  const approveBatch = async () => {
    if (selecionados.length === 0) return;
    const delegadas = selecionados.filter(
      (req) => req.approval_authority.approve.source === 'delegated',
    ).length;
    const origemDelegada =
      delegadas > 0 ? ` ${delegadas} decisão(ões) usarão autoridade temporariamente delegada.` : '';
    const confirmado = await askConfirm({
      title: `Aprovar ${selecionados.length} pedido(s)?`,
      description: `Cada pedido é validado individualmente pelo banco.${origemDelegada}`,
      confirmLabel: 'Aprovar lote',
    });
    if (confirmado) {
      batchMutation.mutate(
        selecionados.map((req) => ({ requestId: req.id, orderId: req.order_id })),
      );
    }
  };

  return {
    selecionaveis,
    selectedIds,
    selecionados,
    allSelected: selecionaveis.length > 0 && selecionados.length === selecionaveis.length,
    toggleOne,
    toggleAll,
    approveBatch,
    batchPending: batchMutation.isPending,
  };
}

function ApprovalBatchBar({
  batch,
  decisionPending,
}: {
  batch: ReturnType<typeof useApprovalBatch>;
  decisionPending: boolean;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-md border bg-muted/30 px-3 py-2">
      <div className="flex items-center gap-2 text-sm">
        <Checkbox
          id="selecionar-todos-aprovacoes"
          checked={batch.allSelected}
          onCheckedChange={(checked) => batch.toggleAll(checked === true)}
          aria-label="Selecionar todos os pedidos que você pode aprovar"
        />
        <label htmlFor="selecionar-todos-aprovacoes" className="cursor-pointer select-none">
          Selecionar todos ({batch.selecionaveis.length})
        </label>
      </div>
      <Button
        size="sm"
        className="bg-sicoob-green hover:bg-sicoob-green-dark text-white gap-2"
        onClick={batch.approveBatch}
        disabled={batch.selecionados.length === 0 || batch.batchPending || decisionPending}
      >
        <Check className="h-4 w-4" />
        {batch.batchPending
          ? 'Aprovando…'
          : `Aprovar em lote${batch.selecionados.length > 0 ? ` (${batch.selecionados.length})` : ''}`}
      </Button>
    </div>
  );
}

type ApprovalHistoryRow = Awaited<
  ReturnType<typeof sicoobApprovalService.listApprovalHistory>
>[number];

type HistoryFilter = 'all' | 'approved' | 'rejected';

const HISTORY_FILTERS: { key: HistoryFilter; label: string }[] = [
  { key: 'all', label: 'Todas' },
  { key: 'approved', label: 'Aprovadas' },
  { key: 'rejected', label: 'Rejeitadas' },
];

/** Colunas do CSV/JSON do hist?rico: as mesmas da tabela. O valor ? o de
 * `amount_at_request` e o limite ? o vigente NA ?POCA, nunca o de hoje. */
const HISTORY_EXPORT_COLUMNS = [
  { key: 'posto', header: 'Posto de atendimento' },
  { key: 'decisao', header: 'Decis?o' },
  { key: 'valor_solicitado', header: 'Valor solicitado (R$)' },
  { key: 'limite_na_epoca', header: 'Limite na ?poca (R$)' },
  { key: 'solicitante', header: 'Solicitante' },
  { key: 'motivo', header: 'Motivo da rejei??o' },
  { key: 'aprovador', header: 'Aprovador' },
  { key: 'decidido_em', header: 'Decidido em' },
];

function historyToExportRow(r: ApprovalHistoryRow) {
  return {
    posto: r.sicoob_orders?.postos_atendimento?.nome ?? '',
    decisao: r.status === 'approved' ? 'Aprovada' : 'Rejeitada',
    valor_solicitado: r.amount_at_request,
    limite_na_epoca: r.threshold_at_request,
    solicitante: r.requester_name ?? '',
    motivo: r.rejection_reason ?? '',
    aprovador: r.approver_name ?? '',
    decidido_em: format(new Date(r.updated_at), 'dd/MM/yyyy HH:mm'),
  };
}

/**
 * Histórico de alçadas: decisões já tomadas, com o valor e o limite vigente NA
 * ÉPOCA (`amount_at_request`/`threshold_at_request`). O limite de hoje não
 * explica uma aprovação de ontem. Tarefa 223 (#207).
 */
function ApprovalHistoryRowView({ row: r }: { row: ApprovalHistoryRow }) {
  const aprovada = r.status === 'approved';
  // o motivo só faz sentido para rejeitada; aprovada nunca mostra
  // o histórico já vem filtrado entre aprovadas e rejeitadas
  const motivo = r.rejection_reason;
  return (
    <TableRow>
      <TableCell className="font-medium">
        {r.sicoob_orders?.postos_atendimento?.nome ?? '—'}
      </TableCell>
      <TableCell>
        <Badge
          variant="outline"
          className={historyBadgeClass(aprovada)}
          title={r.rejection_reason ?? undefined}
        >
          {aprovada ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
          {aprovada ? 'Aprovada' : 'Rejeitada'}
        </Badge>
      </TableCell>
      <TableCell className="font-semibold text-sicoob-green-dark">
        {formatCurrency(r.amount_at_request)}
      </TableCell>
      <TableCell className="text-sm text-muted-foreground">
        Limite na época: {formatCurrency(r.threshold_at_request)}
      </TableCell>
      <TableCell>
        {r.requester_name ?? '—'}
        {motivo && <div className="text-xs text-muted-foreground">Motivo: {motivo}</div>}
      </TableCell>
      <TableCell>{r.approver_name ?? '—'}</TableCell>
      <TableCell className="text-sm">{format(new Date(r.updated_at), 'dd/MM/yyyy HH:mm')}</TableCell>
    </TableRow>
  );
}

function ApprovalHistoryCard() {
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const { data: history, isError, refetch } = useQuery({
    queryKey: ['sicoob-approval-history'],
    queryFn: () => sicoobApprovalService.listApprovalHistory(50),
  });

  const rows = (history ?? []).filter((r) => filter === 'all' || r.status === filter);

  return (
    <Card className="border-[1.5px]">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clock className="h-5 w-5 text-sicoob-green" />
          Histórico de Aprovações
          <span className="text-sm font-normal text-muted-foreground">
            {filter === 'all' ? 'Todas as suas decisões' : 'Suas decisões deste tipo'}
          </span>
        </CardTitle>
        <CardDescription>
          O que já foi decidido, com o limite que valia no momento da decisão.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2" role="group" aria-label="Filtrar histórico de aprovações">
          <div className="flex flex-1 flex-wrap gap-2">
          {HISTORY_FILTERS.map(({ key, label }) => (
            <Button
              key={key}
              size="sm"
              variant={filter === key ? 'default' : 'outline'}
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
            >
              {label}
            </Button>
          ))}
          </div>
          <ExportButton
            filename="sicoob-aprovacoes-historico"
            rows={rows.map(historyToExportRow)}
            columns={HISTORY_EXPORT_COLUMNS}
            formats={["csv", "json"]}
            size="sm"
            variant="outline"
            label="Exportar"
            disabled={rows.length === 0}
          />
        </div>

        {isError ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 rounded-md border p-3">
            <span className="text-muted-foreground">Não foi possível carregar o histórico.</span>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              Tentar novamente
            </Button>
          </div>
        ) : rows.length === 0 ? (
          <p className="text-muted-foreground">Nenhuma decisão registrada ainda.</p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Posto</TableHead>
                  <TableHead>Decisão</TableHead>
                  <TableHead>Valor do pedido</TableHead>
                  <TableHead>Limite na época</TableHead>
                  <TableHead>Solicitante</TableHead>
                  <TableHead>Quem decidiu</TableHead>
                  <TableHead>Quando</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r: ApprovalHistoryRow) => (
                  <ApprovalHistoryRowView key={r.id} row={r} />
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

const approvalRowLabel = (
  request: BatchableApproval & {
    sicoob_orders?: { postos_atendimento?: { nome: string } | null } | null;
  },
) => request.sicoob_orders?.postos_atendimento?.nome ?? request.order_id;

export default function GestorApprovalsPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { data: approvals, isLoading } = useQuery({
    queryKey: ['sicoob-pending-approvals'],
    queryFn: () => sicoobApprovalService.listPendingApprovals(),
  });

  const approveMutation = useMutation({
    mutationFn: ({ id, orderId }: { id: string; orderId: string }) =>
      sicoobApprovalService.approveOrder(id, orderId),
    onSuccess: () => {
      toast.success('Pedido aprovado com sucesso!');
      queryClient.invalidateQueries({ queryKey: ['sicoob-pending-approvals'] });
      queryClient.invalidateQueries({ queryKey: ['sicoob-gestor-stats'] });
    },
    onError: (error) => {
      console.error('Error approving:', error);
      toast.error('Erro ao aprovar pedido.');
    },
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, orderId, reason }: { id: string; orderId: string; reason: string }) =>
      sicoobApprovalService.rejectOrder(id, orderId, reason),
    onSuccess: () => {
      toast.success('Pedido rejeitado.');
      queryClient.invalidateQueries({ queryKey: ['sicoob-pending-approvals'] });
      queryClient.invalidateQueries({ queryKey: ['sicoob-gestor-stats'] });
    },
    onError: (error) => {
      console.error('Error rejecting:', error);
      toast.error('Erro ao rejeitar pedido.');
    },
  });

  const handleApprove = async (id: string, orderId: string, delegated: boolean) => {
    const origin = delegated ? ' Você atuará com autoridade temporariamente delegada.' : '';
    if (
      await askConfirm({
        title: 'Aprovar pedido?',
        description: `Confirma a aprovação deste pedido?${origin}`,
        confirmLabel: 'Aprovar',
      })
    ) {
      approveMutation.mutate({ id, orderId });
    }
  };

  const handleReject = (id: string, orderId: string, delegated: boolean) => {
    const origin = delegated ? ' A decisão usará autoridade temporariamente delegada.' : '';
    const reason = prompt(`Por favor, informe o motivo da rejeição.${origin}`);
    if (reason) {
      rejectMutation.mutate({ id, orderId, reason });
    }
  };

  const decisionPending = approveMutation.isPending || rejectMutation.isPending;

  const batch = useApprovalBatch(approvals, () => {
    queryClient.invalidateQueries({ queryKey: ['sicoob-pending-approvals'] });
    queryClient.invalidateQueries({ queryKey: ['sicoob-gestor-stats'] });
  });

  return (
    <>
      <PageSEO
        title="Aprovações Pendentes"
        description="Gerencie pedidos que excederam o orçamento."
        path="/gestor/aprovacoes"
        noIndex
      />
      <div className="container mx-auto p-6 space-y-6 animate-fade-in">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold font-display tracking-tight text-sicoob-green-dark">
              Fila de Aprovações
            </h1>
            <p className="text-muted-foreground">
              Pedidos que aguardam validação por excederem o orçamento do PA.
            </p>
          </div>
        </div>

        <Card className="border-[1.5px]">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-status-production" />
              Solicitações Pendentes
            </CardTitle>
            <CardDescription>Analise cuidadosamente cada pedido antes de aprovar.</CardDescription>
          </CardHeader>
          <CardContent>
            {!isLoading && batch.selecionaveis.length > 0 && (
              <ApprovalBatchBar batch={batch} decisionPending={decisionPending} />
            )}
            {isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : approvals?.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <Check className="h-12 w-12 mx-auto mb-4 opacity-20" />
                <p>Nenhuma aprovação pendente no momento.</p>
              </div>
            ) : (
              <div className="rounded-md border overflow-hidden">
                <Table>
                  <TableHeader className="bg-muted/50">
                    <TableRow>
                      <TableHead className="w-10">
                        <span className="sr-only">Selecionar</span>
                      </TableHead>
                      <TableHead>Data Solicitação</TableHead>
                      <TableHead>PA / Solicitante</TableHead>
                      <TableHead>Valor Pedido</TableHead>
                      <TableHead>Motivo</TableHead>
                      <TableHead>Excesso</TableHead>
                      <TableHead className="sticky right-0 bg-card bg-gradient-to-r from-muted/50 to-muted/50 px-2 text-right">Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {approvals?.map((req) => {
                      const excess = req.amount_at_request - req.threshold_at_request;
                      const delegated = usesDelegatedAuthority(req.approval_authority);
                      return (
                        <TableRow key={req.id}>
                          <TableCell>
                            <Checkbox
                              checked={batch.selectedIds.includes(req.id)}
                              onCheckedChange={(checked) =>
                                batch.toggleOne(req.id, checked === true)
                              }
                              disabled={
                                !req.approval_authority.approve.can_decide || batch.batchPending
                              }
                              aria-label={`Selecionar pedido ${approvalRowLabel(req)}`}
                            />
                          </TableCell>
                          <TableCell className="text-sm">
                            {format(new Date(req.created_at), 'dd/MM/yyyy HH:mm')}
                          </TableCell>
                          <TableCell>
                            <div className="font-medium">
                              {req.sicoob_orders?.postos_atendimento?.nome}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {req.sicoob_orders?.profiles?.full_name}
                            </div>
                          </TableCell>
                          <TableCell className="font-semibold text-sicoob-green-dark">
                            {formatCurrency(req.amount_at_request)}
                          </TableCell>
                          <TableCell
                            className="max-w-[200px] truncate text-sm"
                            title={req.request_reason ?? undefined}
                          >
                            {req.request_reason}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className="text-destructive bg-destructive/5 border-destructive/20 gap-1"
                            >
                              <AlertTriangle className="h-3 w-3" />
                              {formatCurrency(excess)}
                            </Badge>
                          </TableCell>
                          <TableCell className="sticky right-0 bg-card px-2 text-right">
                            <div className="flex flex-col items-end gap-2">
                              {delegated && (
                                <Badge variant="secondary" className="gap-1 text-sicoob-green-dark">
                                  <ShieldCheck className="h-3 w-3" />
                                  Autoridade delegada
                                </Badge>
                              )}
                              <div className="flex justify-end gap-2">
                                <Button variant="outline" size="sm" asChild>
                                  <Link to={`/sicoob/pedidos/${req.order_id}`}>
                                    <Eye className="h-4 w-4" />
                                  </Link>
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="text-destructive hover:bg-destructive/10 hover:text-destructive border-destructive/20"
                                  onClick={() =>
                                    handleReject(
                                      req.id,
                                      req.order_id,
                                      req.approval_authority.reject.source === 'delegated',
                                    )
                                  }
                                  disabled={decisionIsDisabled(
                                    req.approval_authority.reject.can_decide,
                                    decisionPending,
                                  )}
                                  aria-label="Rejeitar solicitação"
                                >
                                  <X className="h-4 w-4" />
                                </Button>
                                <Button
                                  size="sm"
                                  className="bg-sicoob-green hover:bg-sicoob-green-dark text-white"
                                  onClick={() =>
                                    handleApprove(
                                      req.id,
                                      req.order_id,
                                      req.approval_authority.approve.source === 'delegated',
                                    )
                                  }
                                  disabled={decisionIsDisabled(
                                    req.approval_authority.approve.can_decide,
                                    decisionPending,
                                  )}
                                  aria-label="Aprovar solicitação"
                                >
                                  <Check className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        <ApprovalHistoryCard />

        <LimitIncreaseApprovalsCard />

        <ManagerNotificationChannelsCard />
      </div>
    </>
  );
}
