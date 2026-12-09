import { useState } from 'react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { PageSEO } from '@/components/seo/PageSEO';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  TEST_SUITE_TYPES,
  TEST_SUITE_TYPE_LABELS,
  summarizeTestSuiteRun,
  useTestSuiteRuns,
  type TestSuitePeriod,
  type TestSuiteRun,
  type TestSuiteType,
} from '@/hooks/useTestSuiteRuns';

const PAGE_SIZE = 25;

const PERIOD_LABELS: Record<TestSuitePeriod, string> = {
  all: 'Todo o histórico',
  '7d': 'Últimos 7 dias',
  '30d': 'Últimos 30 dias',
  '90d': 'Últimos 90 dias',
};

const typeLabel = (type: string) => TEST_SUITE_TYPE_LABELS[type as TestSuiteType] ?? type;

const formatDate = (iso: string | null) =>
  iso ? format(new Date(iso), 'dd/MM/yyyy HH:mm:ss', { locale: ptBR }) : '—';

function StatusBadge({ passed }: { passed: boolean | null }) {
  if (passed === null) return <Badge variant="outline">Sem veredito</Badge>;
  return <Badge variant={passed ? 'default' : 'destructive'}>{passed ? 'Aprovado' : 'Reprovado'}</Badge>;
}

function RunRow({ run, onOpen }: { run: TestSuiteRun; onOpen: (run: TestSuiteRun) => void }) {
  const summary = summarizeTestSuiteRun(run);
  return (
    <TableRow>
      <TableCell className="whitespace-nowrap text-sm">{formatDate(run.executed_at)}</TableCell>
      <TableCell>{typeLabel(run.test_type)}</TableCell>
      <TableCell>
        <StatusBadge passed={summary.passed} />
      </TableCell>
      <TableCell className="text-sm">{summary.p95Ms === null ? '—' : `${summary.p95Ms} ms`}</TableCell>
      <TableCell className="text-sm">{summary.errorRate === null ? '—' : `${summary.errorRate}%`}</TableCell>
      <TableCell className="font-mono text-sm">{summary.gitSha ? summary.gitSha.slice(0, 7) : '—'}</TableCell>
      <TableCell>
        <Button variant="outline" size="sm" onClick={() => onOpen(run)}>
          Detalhes
        </Button>
      </TableCell>
    </TableRow>
  );
}

function RunsBody({ runs, onOpen }: { runs: TestSuiteRun[]; onOpen: (run: TestSuiteRun) => void }) {
  if (runs.length === 0) {
    return (
      <TableRow>
        <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
          Nenhuma execução registrada. Rode <code>npm run test:load</code> com{' '}
          <code>LOAD_TEST_RECORD=1</code> para gravar a primeira.
        </TableCell>
      </TableRow>
    );
  }
  return (
    <>
      {runs.map((run) => (
        <RunRow key={run.id} run={run} onOpen={onOpen} />
      ))}
    </>
  );
}

function RunDetail({ run, onClose }: { run: TestSuiteRun | null; onClose: () => void }) {
  return (
    <Sheet open={run !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        {run && (
          <>
            <SheetHeader>
              <SheetTitle>{typeLabel(run.test_type)}</SheetTitle>
              <SheetDescription>{formatDate(run.executed_at)}</SheetDescription>
            </SheetHeader>
            <h3 className="mt-4 text-sm font-semibold">Resultados</h3>
            <pre className="mt-2 overflow-x-auto rounded-md bg-muted p-3 text-xs">
              {JSON.stringify(run.results, null, 2)}
            </pre>
            <h3 className="mt-4 text-sm font-semibold">Metadados</h3>
            <pre className="mt-2 overflow-x-auto rounded-md bg-muted p-3 text-xs">
              {JSON.stringify(run.metadata ?? {}, null, 2)}
            </pre>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

interface RunFiltersProps {
  testType: TestSuiteType | null;
  period: TestSuitePeriod;
  onTypeChange: (value: TestSuiteType | null) => void;
  onPeriodChange: (value: TestSuitePeriod) => void;
}

function RunFilters({ testType, period, onTypeChange, onPeriodChange }: RunFiltersProps) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex flex-wrap gap-4">
          <Select
            value={testType ?? 'all'}
            onValueChange={(value) => onTypeChange(value === 'all' ? null : (value as TestSuiteType))}
          >
            <SelectTrigger className="w-[220px]" aria-label="Filtrar por tipo de suíte">
              <SelectValue placeholder="Tipo" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os tipos</SelectItem>
              {TEST_SUITE_TYPES.map((type) => (
                <SelectItem key={type} value={type}>
                  {TEST_SUITE_TYPE_LABELS[type]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={period} onValueChange={(value) => onPeriodChange(value as TestSuitePeriod)}>
            <SelectTrigger className="w-[220px]" aria-label="Filtrar por período">
              <SelectValue placeholder="Período" />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(PERIOD_LABELS) as TestSuitePeriod[]).map((key) => (
                <SelectItem key={key} value={key}>
                  {PERIOD_LABELS[key]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardContent>
    </Card>
  );
}

function RunsPagination({
  page,
  totalPages,
  totalCount,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  totalCount: number;
  onPageChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-between">
      <p className="text-sm text-muted-foreground">
        Página {page} de {totalPages} ({totalCount} execuções)
      </p>
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          aria-label="Página anterior"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="sm"
          aria-label="Próxima página"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

function RunsTable({ runs, onOpen }: { runs: TestSuiteRun[]; onOpen: (run: TestSuiteRun) => void }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Data/Hora</TableHead>
          <TableHead>Tipo</TableHead>
          <TableHead>Veredito</TableHead>
          <TableHead>p95</TableHead>
          <TableHead>Taxa de erro</TableHead>
          <TableHead>Commit</TableHead>
          <TableHead />
        </TableRow>
      </TableHeader>
      <TableBody>
        <RunsBody runs={runs} onOpen={onOpen} />
      </TableBody>
    </Table>
  );
}

function LoadError({ error, retrying, onRetry }: { error: unknown; retrying: boolean; onRetry: () => void }) {
  return (
    <Alert variant="destructive" role="alert">
      <AlertTitle>Não foi possível carregar as execuções</AlertTitle>
      <AlertDescription className="space-y-2">
        <p>{error instanceof Error ? error.message : 'Erro desconhecido.'}</p>
        <Button variant="outline" size="sm" onClick={onRetry} disabled={retrying}>
          Tentar novamente
        </Button>
      </AlertDescription>
    </Alert>
  );
}

function LoadingRows() {
  return (
    <div className="space-y-2" role="status" aria-label="Carregando execuções">
      <Skeleton className="h-8 w-full" />
      <Skeleton className="h-8 w-full" />
      <Skeleton className="h-8 w-full" />
    </div>
  );
}

type RunsData = NonNullable<ReturnType<typeof useTestSuiteRuns>['data']>;

function RunsCard({
  data,
  isLoading,
  page,
  onPageChange,
  onOpen,
}: {
  data: RunsData | undefined;
  isLoading: boolean;
  page: number;
  onPageChange: (page: number) => void;
  onOpen: (run: TestSuiteRun) => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Histórico</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? <LoadingRows /> : <RunsTable runs={data?.runs ?? []} onOpen={onOpen} />}
        {data && (
          <RunsPagination
            page={page}
            totalPages={data.totalPages}
            totalCount={data.totalCount}
            onPageChange={onPageChange}
          />
        )}
      </CardContent>
    </Card>
  );
}

function PageHeader() {
  return (
    <>
      <PageSEO
        title="Execuções de testes"
        description="Histórico de teste de carga, fuzzing e simulação de webhook."
        path="/admin/qualidade/suites"
        noIndex
      />
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">Execuções de testes</h1>
        <p className="text-muted-foreground">
          Histórico das suítes não funcionais, para acompanhar regressão de latência e de erro.
        </p>
      </div>
    </>
  );
}

export default function AdminTestSuitesPage() {
  const [page, setPage] = useState(1);
  const [testType, setTestType] = useState<TestSuiteType | null>(null);
  const [period, setPeriod] = useState<TestSuitePeriod>('all');
  const [selected, setSelected] = useState<TestSuiteRun | null>(null);
  const { data, isLoading, isError, error, refetch, isFetching } = useTestSuiteRuns({
    page,
    pageSize: PAGE_SIZE,
    testType,
    period,
  });

  return (
    <div className="mx-auto w-full max-w-[1920px] animate-fade-in space-y-3 px-3 py-3 pb-24 sm:space-y-4 sm:px-4 sm:py-4 md:pb-6 lg:px-6 xl:px-8">
      <PageHeader />
      <RunFilters
        testType={testType}
        period={period}
        onTypeChange={(value) => {
          setTestType(value);
          setPage(1);
        }}
        onPeriodChange={(value) => {
          setPeriod(value);
          setPage(1);
        }}
      />
      {isError ? (
        <LoadError error={error} retrying={isFetching} onRetry={() => void refetch()} />
      ) : (
        <RunsCard data={data} isLoading={isLoading} page={page} onPageChange={setPage} onOpen={setSelected} />
      )}
      <RunDetail run={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
