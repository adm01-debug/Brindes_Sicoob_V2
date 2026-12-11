import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useScrollLockFix } from '@/hooks/useScrollLockFix';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import { formatCurrency } from '@/lib/format';

export interface AjusteDeVerba {
  id: string;
  campo: string;
  valor_anterior: number | null;
  valor_novo: number | null;
  actor_id: string | null;
  observacoes: string | null;
  created_at: string;
}

const RUBRICA_DO_CAMPO: Record<string, string> = {
  verba_total: 'Verba total',
  limite_alcada: 'Limite de alçada',
  observacoes: 'Observações',
  criacao: 'Criação da verba',
};

export function rubricaDoAjuste(campo: string): string {
  return RUBRICA_DO_CAMPO[campo] ?? campo;
}

const ERRO_DESCONHECIDO = 'erro desconhecido';

function variacaoDoAjuste(ajuste: AjusteDeVerba): string {
  if (ajuste.valor_anterior === null && ajuste.valor_novo === null) return '—';
  const anterior = ajuste.valor_anterior === null ? '—' : formatCurrency(ajuste.valor_anterior);
  const novo = ajuste.valor_novo === null ? '—' : formatCurrency(ajuste.valor_novo);
  return `${anterior} → ${novo}`;
}

/** `pa_budget_adjustments.actor_id` referencia `auth.users`, sem FK pra `profiles`: o nome exige um
 * segundo select, não um embed do PostgREST. */
async function buscarNomesDosAtores(actorIds: (string | null)[]): Promise<Record<string, string>> {
  const ids = Array.from(new Set(actorIds.filter((id): id is string => !!id)));
  if (ids.length === 0) return {};
  const { data, error } = await supabase
    .from('profiles')
    .select('user_id, full_name')
    .in('user_id', ids);
  if (error) throw error;
  return Object.fromEntries(
    (data ?? []).map((p) => [p.user_id, p.full_name || 'Usuário sem nome']),
  );
}

export interface LancamentoDeVerba {
  id: string;
  competencia_ano: number;
  competencia_mes: number;
  tipo: string;
  estado: string;
  valor: number;
  motivo: string | null;
  order_id: string | null;
  created_at: string;
}

export interface ReconciliacaoDeVerba {
  pa_budget_id: string | null;
  planejado: number;
  reservado_agregado: number;
  reservado_livro: number;
  comprometido_agregado: number;
  comprometido_livro: number;
  consumido_agregado: number;
  consumido_livro: number;
  divergente: boolean;
}

const numeroOuZero = (valor: unknown) => {
  const n = typeof valor === 'number' ? valor : Number(valor);
  return Number.isFinite(n) ? n : 0;
};

/**
 * O saldo em `pa_budgets` e um agregado; `pa_budget_entries` e o livro que o
 * compoe. Sem esta comparacao, um consumo lancado sem pedido atribuivel
 * aparece no saldo sem nenhuma linha que o explique.
 */
export function normalizarReconciliacao(bruto: unknown): ReconciliacaoDeVerba | null {
  if (!bruto || typeof bruto !== 'object') return null;
  const r = bruto as Record<string, unknown>;
  return {
    pa_budget_id: typeof r.pa_budget_id === 'string' ? r.pa_budget_id : null,
    planejado: numeroOuZero(r.planejado),
    reservado_agregado: numeroOuZero(r.reservado_agregado),
    reservado_livro: numeroOuZero(r.reservado_livro),
    comprometido_agregado: numeroOuZero(r.comprometido_agregado),
    comprometido_livro: numeroOuZero(r.comprometido_livro),
    consumido_agregado: numeroOuZero(r.consumido_agregado),
    consumido_livro: numeroOuZero(r.consumido_livro),
    divergente: r.divergente === true,
  };
}

export function totalDoLivro(lancamentos: LancamentoDeVerba[], estado: string): number {
  return lancamentos
    .filter((l) => l.estado === estado)
    .reduce((soma, l) => soma + numeroOuZero(l.valor), 0);
}

export function origemDoLancamento(lancamento: LancamentoDeVerba): string {
  return lancamento.order_id ? 'Pedido' : 'Sem pedido atribuível';
}

/** Lancamentos sem pedido sao os que a conciliacao por pedidos nao consegue explicar. */
export function lancamentosSemPedido(lancamentos: LancamentoDeVerba[]): LancamentoDeVerba[] {
  return lancamentos.filter((l) => !l.order_id);
}

export function competenciaDoLancamento(lancamento: LancamentoDeVerba): string {
  const mes = String(lancamento.competencia_mes).padStart(2, '0');
  return `${mes}/${lancamento.competencia_ano}`;
}

function SeloDeConciliacao({ reconciliacao }: { reconciliacao: ReconciliacaoDeVerba | null }) {
  if (!reconciliacao) {
    return (
      <span className="text-xs text-muted-foreground">
        Não foi possível conciliar o saldo com o livro de lançamentos.
      </span>
    );
  }
  if (!reconciliacao.divergente) {
    return (
      <span className="flex items-center gap-1.5 text-xs text-status-delivered">
        <CheckCircle2 className="h-3.5 w-3.5" />
        Saldo confere com o livro de lançamentos
      </span>
    );
  }
  return (
    <span className="flex items-start gap-1.5 text-xs font-medium text-destructive">
      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>
        Saldo divergente do livro — reservado {formatCurrency(reconciliacao.reservado_agregado)}{' '}
        (livro {formatCurrency(reconciliacao.reservado_livro)}) · comprometido{' '}
        {formatCurrency(reconciliacao.comprometido_agregado)} (livro{' '}
        {formatCurrency(reconciliacao.comprometido_livro)}) · consumido{' '}
        {formatCurrency(reconciliacao.consumido_agregado)} (livro{' '}
        {formatCurrency(reconciliacao.consumido_livro)})
      </span>
    </span>
  );
}

function TabelaDoLivro({ lancamentos }: { lancamentos: LancamentoDeVerba[] }) {
  if (lancamentos.length === 0) {
    return (
      <p className="py-4 text-center text-sm text-muted-foreground">
        Nenhum lançamento nesta competência.
      </p>
    );
  }
  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Quando</TableHead>
            <TableHead>Competência</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead>Origem</TableHead>
            <TableHead>Motivo</TableHead>
            <TableHead className="text-right">Valor</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {lancamentos.map((l) => (
            <TableRow key={l.id}>
              <TableCell className="whitespace-nowrap text-xs">
                {new Date(l.created_at).toLocaleDateString('pt-BR')}
              </TableCell>
              <TableCell className="whitespace-nowrap text-xs">
                {competenciaDoLancamento(l)}
              </TableCell>
              <TableCell>
                <Badge variant={l.estado === 'consumido' ? 'default' : 'secondary'}>
                  {l.estado}
                </Badge>
              </TableCell>
              <TableCell className="text-xs">{origemDoLancamento(l)}</TableCell>
              <TableCell className="max-w-[22rem] text-xs">{l.motivo || '—'}</TableCell>
              <TableCell className="whitespace-nowrap text-right font-medium">
                {formatCurrency(numeroOuZero(l.valor))}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function ResumoDosTotais({
  lancamentos,
  semPedido,
  reconciliacao,
}: {
  lancamentos: LancamentoDeVerba[];
  semPedido: LancamentoDeVerba[];
  reconciliacao: ReconciliacaoDeVerba | null;
}) {
  const totalSemPedido = semPedido
    .filter((l) => l.estado === 'consumido')
    .reduce((soma, l) => soma + numeroOuZero(l.valor), 0);
  const existeDivergencia = reconciliacao?.divergente === true;
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-3 gap-3 text-sm">
        <div>
          <div className="text-xs text-muted-foreground">Consumido no livro</div>
          <div className="font-semibold">
            {formatCurrency(totalDoLivro(lancamentos, 'consumido'))}
          </div>
        </div>
        <div>
          <div className="text-xs text-muted-foreground">Comprometido no livro</div>
          <div className="font-semibold">
            {formatCurrency(totalDoLivro(lancamentos, 'comprometido'))}
          </div>
        </div>
        <div>
          <div className="text-xs text-muted-foreground">Reservado no livro</div>
          <div className="font-semibold">
            {formatCurrency(totalDoLivro(lancamentos, 'reservado'))}
          </div>
        </div>
      </div>
      {totalSemPedido > 0 && (
        <p className="text-xs text-muted-foreground">
          {formatCurrency(totalSemPedido)} de consumo não vem de nenhum pedido.{' '}
          {existeDivergencia
            ? 'É o que explica a maior parte da discrepância na coluna “Calculado nos pedidos”.'
            : 'O livro e o agregado conferem, mas esse valor justifica a diferença na coluna “Calculado nos pedidos”.'}
        </p>
      )}
    </div>
  );
}

function TabelaDeAjustes({
  ajustes,
  nomesDosAtores,
}: {
  ajustes: AjusteDeVerba[];
  nomesDosAtores: Record<string, string>;
}) {
  if (ajustes.length === 0) {
    return (
      <p className="py-4 text-center text-sm text-muted-foreground">
        Nenhum ajuste registrado nesta competência.
      </p>
    );
  }
  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Quando</TableHead>
            <TableHead>Campo</TableHead>
            <TableHead>Anterior → novo</TableHead>
            <TableHead>Quem</TableHead>
            <TableHead>Observação</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {ajustes.map((a) => (
            <TableRow key={a.id}>
              <TableCell className="whitespace-nowrap text-xs">
                {new Date(a.created_at).toLocaleString('pt-BR')}
              </TableCell>
              <TableCell>
                <Badge variant="secondary">{rubricaDoAjuste(a.campo)}</Badge>
              </TableCell>
              <TableCell className="whitespace-nowrap text-xs">{variacaoDoAjuste(a)}</TableCell>
              <TableCell className="text-xs">
                {a.actor_id ? (nomesDosAtores[a.actor_id] ?? 'Carregando…') : 'Sistema'}
              </TableCell>
              <TableCell className="max-w-[18rem] text-xs">{a.observacoes || '—'}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export interface PropsDoDetalhe {
  aberto: boolean;
  aoMudarAbertura: (aberto: boolean) => void;
  paId: string;
  paNome: string | null;
  ano: number;
  mes: number;
  /** Botão que abriu o detalhe; recebe o foco de volta quando o diálogo fecha. */
  gatilhoAtual?: HTMLElement | null;
}

function AvisosDeFalha({
  reconciliacao,
  lancamentos,
}: {
  reconciliacao: ReturnType<typeof useQuery>;
  lancamentos: ReturnType<typeof useQuery>;
}) {
  return (
    <>
      {reconciliacao.isError && (
        <p className="text-xs text-destructive">
          Falha ao conciliar: {(reconciliacao.error as Error)?.message ?? ERRO_DESCONHECIDO}
        </p>
      )}
      {lancamentos.isError && (
        <p className="text-xs text-destructive">
          Falha ao ler os lançamentos: {(lancamentos.error as Error)?.message ?? ERRO_DESCONHECIDO}
        </p>
      )}
    </>
  );
}

function ConteudoDoLivro({
  reconciliacao,
  lancamentos,
}: {
  reconciliacao: ReconciliacaoDeVerba | null;
  lancamentos: LancamentoDeVerba[];
}) {
  return (
    <>
      <SeloDeConciliacao reconciliacao={reconciliacao} />
      <ResumoDosTotais
        lancamentos={lancamentos}
        semPedido={lancamentosSemPedido(lancamentos)}
        reconciliacao={reconciliacao}
      />
      <TabelaDoLivro lancamentos={lancamentos} />
    </>
  );
}

/** Agrupa as queries do livro de lançamentos (entradas + conciliação) para manter
 * `BudgetEntriesDialog` abaixo do limite de complexidade do lint. */
function useDetalheDaVerba(paId: string, ano: number, mes: number, aberto: boolean) {
  const lancamentosQuery = useQuery({
    queryKey: ['pa_budget_entries', paId, ano, mes],
    enabled: aberto && !!paId,
    refetchOnMount: 'always',
    staleTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('pa_budget_entries')
        .select(
          'id, competencia_ano, competencia_mes, tipo, estado, valor, motivo, order_id, created_at',
        )
        .eq('pa_id', paId)
        .eq('competencia_ano', ano)
        .eq('competencia_mes', mes)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as LancamentoDeVerba[];
    },
  });

  const reconciliacaoQuery = useQuery({
    queryKey: ['pa_budget_reconcile', paId, ano, mes],
    enabled: aberto && !!paId,
    refetchOnMount: 'always',
    staleTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('pa_budget_reconcile', {
        p_pa_id: paId,
        p_ano: ano,
        p_mes: mes,
      });
      if (error) throw error;
      const primeira = Array.isArray(data) ? data[0] : data;
      return normalizarReconciliacao(primeira);
    },
  });

  return { lancamentosQuery, reconciliacaoQuery };
}

/** Agrupa as queries da aba "Ajustes de verba" (DB-45), separada de
 * `useDetalheDaVerba` pelo mesmo motivo: manter cada hook abaixo do limite de
 * linhas do lint. */
function useAjustesDaVerba(paId: string, ano: number, mes: number, aberto: boolean) {
  const ajustesQuery = useQuery({
    queryKey: ['pa_budget_adjustments', paId, ano, mes],
    enabled: aberto && !!paId,
    refetchOnMount: 'always',
    staleTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('pa_budget_adjustments')
        .select('id, campo, valor_anterior, valor_novo, actor_id, observacoes, created_at')
        .eq('pa_id', paId)
        .eq('ano', ano)
        .eq('mes', mes)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as AjusteDeVerba[];
    },
  });

  const ajustes = ajustesQuery.data ?? [];
  const nomesDosAtoresQuery = useQuery({
    queryKey: [
      'pa_budget_adjustments_actors',
      paId,
      ano,
      mes,
      ajustes.map((a) => a.actor_id).join(','),
    ],
    enabled: ajustes.length > 0,
    queryFn: () => buscarNomesDosAtores(ajustes.map((a) => a.actor_id)),
  });

  return { ajustesQuery, nomesDosAtoresQuery, ajustes };
}

function AbaLancamentos({
  lancamentosQuery,
  reconciliacaoQuery,
  lancamentos,
}: {
  lancamentosQuery: ReturnType<typeof useQuery<LancamentoDeVerba[]>>;
  reconciliacaoQuery: ReturnType<typeof useQuery<ReconciliacaoDeVerba | null>>;
  lancamentos: LancamentoDeVerba[];
}) {
  const carregando = lancamentosQuery.isLoading || reconciliacaoQuery.isLoading;
  return (
    <>
      <AvisosDeFalha reconciliacao={reconciliacaoQuery} lancamentos={lancamentosQuery} />
      {carregando && (
        <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Carregando lançamentos…
        </div>
      )}
      {!carregando && (lancamentosQuery.isError || reconciliacaoQuery.isError) && (
        <p className="py-6 text-center text-sm text-muted-foreground">
          Não foi possível ler o livro desta competência. Os totais ficam ocultos até a leitura
          funcionar — ausência de lançamentos não foi confirmada.
        </p>
      )}
      {!carregando && !lancamentosQuery.isError && !reconciliacaoQuery.isError && (
        <ConteudoDoLivro
          reconciliacao={reconciliacaoQuery.data ?? null}
          lancamentos={lancamentos}
        />
      )}
    </>
  );
}

function AbaAjustes({
  ajustesQuery,
  ajustes,
  nomesDosAtores,
}: {
  ajustesQuery: ReturnType<typeof useQuery<AjusteDeVerba[]>>;
  ajustes: AjusteDeVerba[];
  nomesDosAtores: Record<string, string>;
}) {
  if (ajustesQuery.isError) {
    return (
      <p className="py-6 text-center text-sm text-destructive">
        Falha ao ler os ajustes: {(ajustesQuery.error as Error)?.message ?? ERRO_DESCONHECIDO}
      </p>
    );
  }
  if (ajustesQuery.isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Carregando ajustes…
      </div>
    );
  }
  return <TabelaDeAjustes ajustes={ajustes} nomesDosAtores={nomesDosAtores} />;
}

/** Só o foco é redirecionado; a limpeza de rolagem continua sendo feita pelo
 * DialogContent, que executa este callback antes do próprio handler. */
function fecharComFoco(gatilhoAtual: HTMLElement | null | undefined) {
  return (evento: Event) => {
    if (!gatilhoAtual) return;
    gatilhoAtual.focus();
    evento.preventDefault();
  };
}

function CabecalhoDoDialogo({
  paNome,
  competencia,
}: {
  paNome: string | null;
  competencia: string;
}) {
  return (
    <DialogHeader>
      <DialogTitle>Lançamentos da verba — {paNome || 'PA'}</DialogTitle>
      <DialogDescription>
        Competência {competencia}. Cada linha é um evento que compôs o saldo consumido, reservado ou
        comprometido.
      </DialogDescription>
    </DialogHeader>
  );
}

export function BudgetEntriesDialog({
  aberto,
  aoMudarAbertura,
  paId,
  paNome,
  ano,
  mes,
  gatilhoAtual,
}: PropsDoDetalhe) {
  const { lancamentosQuery, reconciliacaoQuery } = useDetalheDaVerba(paId, ano, mes, aberto);
  const { ajustesQuery, nomesDosAtoresQuery, ajustes } = useAjustesDaVerba(paId, ano, mes, aberto);

  const lancamentos = lancamentosQuery.data ?? [];
  const competencia = `${String(mes).padStart(2, '0')}/${ano}`;
  // onCloseAutoFocus sobrescreve a limpeza do DialogContent, entao a rolagem
  // fica a cargo do hook, que respeita outras sobreposicoes abertas.
  useScrollLockFix();

  return (
    <Dialog open={aberto} onOpenChange={aoMudarAbertura}>
      <DialogContent className="max-w-4xl" onCloseAutoFocus={fecharComFoco(gatilhoAtual)}>
        <CabecalhoDoDialogo paNome={paNome} competencia={competencia} />
        <Tabs defaultValue="lancamentos" className="flex max-h-[70vh] flex-col">
          <TabsList>
            <TabsTrigger value="lancamentos">Lançamentos</TabsTrigger>
            <TabsTrigger value="ajustes">
              Ajustes de verba{ajustes.length > 0 ? ` (${ajustes.length})` : ''}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="lancamentos" className="space-y-4 overflow-y-auto pr-1">
            <AbaLancamentos
              lancamentosQuery={lancamentosQuery}
              reconciliacaoQuery={reconciliacaoQuery}
              lancamentos={lancamentos}
            />
          </TabsContent>
          <TabsContent value="ajustes" className="space-y-4 overflow-y-auto pr-1">
            <AbaAjustes
              ajustesQuery={ajustesQuery}
              ajustes={ajustes}
              nomesDosAtores={nomesDosAtoresQuery.data ?? {}}
            />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
