import { useState, useEffect, useRef } from 'react';
// import { MainLayout } from "@/components/layout/MainLayout";
import { PageSEO } from '@/components/seo/PageSEO';
import { useAuth } from '@/contexts/AuthContext';
import { Package, Download, FileSpreadsheet, FileText, ShoppingBag, AlertCircle, } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useOrdersList, useOrderActions, ORDER_STATUS_LABELS } from '@/hooks/orders/useOrders';
import { OrderCard } from '@/components/orders/OrderCard';
import { Skeleton } from '@/components/ui/skeleton';
import { useSalesScope } from '@/lib/auth/visibility-scope';
import { ScopeBadge } from '@/components/common/ScopeBadge';
import { Button } from '@/components/ui/button';
import { exportToExcel, exportToPDF } from '@/utils/orderExportUtils';
import { format, parseISO, isValid } from 'date-fns';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { BatchExportDialog } from '@/components/orders/BatchExportDialog';
import { OrderFilters, type OrderFilterValues } from '@/components/orders/OrderFilters';
import { OrderStatsBar } from '@/components/orders/OrderStatsBar';
import { PersistentBreadcrumbs } from '@/components/common/PersistentBreadcrumbs';
import { useRealtimeSync } from '@/hooks/useRealtimeSync';
import { useQueryClient } from '@tanstack/react-query';

type OrdersResponse = NonNullable<ReturnType<typeof useOrdersList>['data']>;
type Order = OrdersResponse['data'][number];
type OrdersFilterState = OrderFilterValues & { page: number };

function exportOrders(orders: Order[], type: 'excel' | 'pdf') {
  const data = orders.map((order) => ({
    ...order,
    status_label: ORDER_STATUS_LABELS[order.status] || order.status,
    total_formatted: (order.total || 0).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }),
    created_at_formatted: format(new Date(order.created_at), 'dd/MM/yyyy'),
  }));
  if (type === 'excel') exportToExcel(data, 'pedidos');
  else exportToPDF(data, 'pedidos');
}

function OrdersHeader() {
  return (
    <div className="space-y-1">
      <PersistentBreadcrumbs />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1
            data-testid="page-title-pedidos"
            className="flex items-center gap-2 font-display text-2xl font-bold text-foreground"
          >
            Meus Pedidos
          </h1>
          <p className="text-sm text-muted-foreground">
            Gerencie e acompanhe o status das suas solicitações
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ScopeBadge />
        </div>
      </div>
    </div>
  );
}

function OrdersToolbar({
  orders,
  filters,
  onFiltersChange,
}: {
  orders: Order[];
  filters: OrdersFilterState;
  onFiltersChange: (filters: OrderFilterValues) => void;
}) {
  return (
    <div className="space-y-4 rounded-xl border bg-card p-4 shadow-sm">
      <OrderFilters onFiltersChange={onFiltersChange} initialValues={filters} />
      <div className="flex items-center justify-between gap-2 border-t pt-4">
        <p className="text-sm text-muted-foreground">
          Mostrando <span className="font-medium text-foreground">{orders.length}</span> pedidos
        </p>
        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="gap-2">
                <Download className="h-4 w-4" /> Exportar
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => exportOrders(orders, 'excel')}>
                <FileSpreadsheet className="mr-2 h-4 w-4" /> Excel (.xlsx)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => exportOrders(orders, 'pdf')}>
                <FileText className="mr-2 h-4 w-4" /> PDF (.pdf)
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <BatchExportDialog entityType="orders" filters={filters} />
        </div>
      </div>
    </div>
  );
}

export function OrdersContent({
  orders,
  isLoading,
  isError,
  onRetry,
  search,
  onDuplicate,
  duplicatingId,
}: {
  orders: Order[];
  isLoading: boolean;
  isError?: boolean;
  onRetry?: () => void;
  search: string;
  onDuplicate?: (orderId: string) => void;
  duplicatingId?: string | null;
}) {
  const navigate = useNavigate();
  if (isLoading)
    return (
      <div className="grid gap-3">
        {[0, 1, 2].map((index) => (
          <Skeleton key={index} className="h-20" />
        ))}
      </div>
    );
  // Sem esta separação, falha de consulta virava "você ainda não tem pedidos".
  // Com pedidos já em tela a falha é de atualização: avisa e mantém a lista,
  // em vez de trocar dado bom por tela de erro.
  if (isError && !orders.length) return <OrdersErrorState onRetry={onRetry} />;
  if (!orders.length) return <OrdersEmptyState search={search} />;
  return (
    <div className="grid gap-3">
      {isError && <OrdersStaleNotice onRetry={onRetry} />}
      {orders.map((order) => (
        <OrderCard
          key={order.id}
          order={order}
          onClick={() => navigate(`/pedidos/${order.id}`)}
          onDuplicate={onDuplicate ? () => onDuplicate(order.id) : undefined}
          isDuplicating={duplicatingId === order.id}
        />
      ))}
    </div>
  );
}

function OrdersStaleNotice({ onRetry }: { onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/5 p-3"
    >
      <div className="flex items-start gap-2">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">Não foi possível atualizar a lista.</span> Os
          pedidos abaixo são da última consulta bem-sucedida.
        </p>
      </div>
      {onRetry && (
        <Button
          size="sm"
          variant="outline"
          aria-label="Tentar novamente a atualização da lista"
          onClick={() => void onRetry()}
        >
          Tentar novamente
        </Button>
      )}
    </div>
  );
}

function OrdersPagination({
  page,
  totalPages,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <div className="mt-8 flex items-center justify-center gap-2">
      <Button
        variant="outline"
        size="sm"
        onClick={() => onPageChange(Math.max(1, page - 1))}
        disabled={page === 1}
      >
        Anterior
      </Button>
      <span className="mx-2 text-sm text-muted-foreground">
        Página {page} de {totalPages}
      </span>
      <Button
        variant="outline"
        size="sm"
        onClick={() => onPageChange(Math.min(totalPages, page + 1))}
        disabled={page === totalPages}
      >
        Próxima
      </Button>
    </div>
  );
}

/**
 * Filtros de pedidos lidos da querystring.
 *
 * `de`/`ate` passam por `parseISO`, não por `new Date`: a string `2026-11-19`
 * seria interpretada em UTC e, em fuso negativo como o nosso, o pedido do dia 19
 * cairia fora do intervalo.
 */
export function filtersFromSearchParams(searchParams: URLSearchParams): OrdersFilterState {
  const parseDay = (value: string | null) => {
    if (!value) return undefined;
    const parsed = parseISO(value);
    return isValid(parsed) ? parsed : undefined;
  };
  const from = parseDay(searchParams.get('de'));
  const to = parseDay(searchParams.get('ate'));
  return {
    search: searchParams.get('q') ?? '',
    status: searchParams.get('status') ?? 'all',
    clientCompany: searchParams.get('empresa') ?? '',
    dateRange: from || to ? { from, to } : undefined,
    // Aceita só inteiro positivo finito — `pagina=1.5` ou `Infinity` chegaria
    // ao range() do PostgREST e a página pareceria vazia sem erro nenhum.
    page: (() => {
      const bruto = Number(searchParams.get('pagina'));
      return Number.isInteger(bruto) && bruto >= 1 && Number.isFinite(bruto) ? bruto : 1;
    })(),
  };
}

export function filtersToSearchParams(filters: OrdersFilterState): URLSearchParams {
  const next = new URLSearchParams();
  if (filters.search) next.set('q', filters.search);
  if (filters.status !== 'all') next.set('status', filters.status);
  if (filters.clientCompany) next.set('empresa', filters.clientCompany);
  if (filters.dateRange?.from) next.set('de', format(filters.dateRange.from, 'yyyy-MM-dd'));
  if (filters.dateRange?.to) next.set('ate', format(filters.dateRange.to, 'yyyy-MM-dd'));
  if (filters.page > 1) next.set('pagina', String(filters.page));
  return next;
}

/** Mantém `filters` e a querystring em sincronia nos dois sentidos. */
function useFiltrosDePedidosNaUrl() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [filters, setFilters] = useState<OrdersFilterState>(() =>
    filtersFromSearchParams(searchParams),
  );
  // `adotandoRef` suspende a escrita uma vez quando a URL muda por fora (voltar
  // do navegador, menu de histórico): sem isso o efeito de escrita rodaria na
  // mesma renderização com o estado antigo e desfaria a navegação.
  const ultimaUrlRef = useRef<string>(searchParams.toString());
  const adotandoRef = useRef(false);

  useEffect(() => {
    const url = searchParams.toString();
    if (url === ultimaUrlRef.current) return;
    ultimaUrlRef.current = url;
    adotandoRef.current = true;
    setFilters((atual) => {
      const proximo = filtersFromSearchParams(searchParams);
      return filtersToSearchParams(atual).toString() === filtersToSearchParams(proximo).toString()
        ? atual
        : proximo;
    });
  }, [searchParams]);

  useEffect(() => {
    if (adotandoRef.current) {
      adotandoRef.current = false;
      return;
    }
    const comoTexto = filtersToSearchParams(filters).toString();
    if (comoTexto !== searchParams.toString()) {
      ultimaUrlRef.current = comoTexto;
      setSearchParams(new URLSearchParams(comoTexto), { replace: true });
    }
  }, [filters, searchParams, setSearchParams]);

  return { filters, setFilters };
}

/**
 * Duplicação de pedido pela RPC `duplicate_order_atomic` (via
 * `useOrderActions`), que já emite os toasts e invalida a lista. Aqui só se
 * controla qual card está em curso e a ida para o pedido novo.
 */
function useDuplicacaoDePedido() {
  const navigate = useNavigate();
  const { duplicateOrder } = useOrderActions();
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);

  const duplicar = async (orderId: string) => {
    if (duplicatingId) return;
    setDuplicatingId(orderId);
    try {
      const novo = await duplicateOrder(orderId);
      if (novo?.id) navigate(`/pedidos/${novo.id}`);
    } finally {
      setDuplicatingId(null);
    }
  };

  return { duplicatingId, duplicar };
}

function useOrdersPageState() {
  const { user } = useAuth();
  const scope = useSalesScope();
  const queryClient = useQueryClient();
  useRealtimeSync('orders', {
    onDataChange: () => {
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
  });
  const { filters, setFilters } = useFiltrosDePedidosNaUrl();
  const { data: response, isLoading, isError, refetch } = useOrdersList(user?.id, scope, {
    search: filters.search,
    status: filters.status,
    clientCompany: filters.clientCompany,
    startDate: filters.dateRange?.from?.toISOString(),
    endDate: filters.dateRange?.to?.toISOString(),
    page: filters.page,
    pageSize: 15,
  });
  const orders = response?.data || [];
  const totalPages = Math.ceil((response?.count || 0) / 15);
  const applyFilters = (values: OrderFilterValues) => setFilters({ ...values, page: 1 });
  const setPage = (page: number) => setFilters((current) => ({ ...current, page }));
  return { filters, orders, totalPages, isLoading, isError, refetch, applyFilters, setPage };
}

export function OrdersPage() {
  const state = useOrdersPageState();
  const duplicacao = useDuplicacaoDePedido();

  return (
    <>
      <PageSEO
        title="Meus Pedidos"
        description="Acompanhe e gerencie todos os seus pedidos em um só lugar."
        path="/pedidos"
      />

      <div className="mx-auto w-full max-w-[1920px] animate-fade-in space-y-6 px-3 py-3 pb-24 sm:px-4 sm:py-4 md:pb-6 lg:px-6 xl:px-8">
        <OrdersHeader />
        <OrderStatsBar />
        <OrdersToolbar
          orders={state.orders}
          filters={state.filters}
          onFiltersChange={state.applyFilters}
        />
        <OrdersContent
          orders={state.orders}
          isLoading={state.isLoading}
          isError={state.isError}
          onRetry={state.refetch}
          search={state.filters.search}
          onDuplicate={(orderId) => void duplicacao.duplicar(orderId)}
          duplicatingId={duplicacao.duplicatingId}
        />
        <OrdersPagination
          page={state.filters.page}
          totalPages={state.totalPages}
          onPageChange={state.setPage}
        />
      </div>
    </>
  );
}

function OrdersErrorState({ onRetry }: { onRetry?: () => void }) {
  return (
    <Card className="border-2 border-dashed border-destructive/40 bg-destructive/5">
      <CardContent className="flex flex-col items-center justify-center gap-3 py-16 text-center">
        <AlertCircle className="h-10 w-10 text-destructive" />
        <h3 className="font-display text-xl font-semibold text-foreground">
          Não foi possível carregar seus pedidos
        </h3>
        <p className="max-w-xs text-sm text-muted-foreground">
          A consulta falhou, então nenhum pedido foi listado — isto não é uma lista vazia.
        </p>
        {onRetry && (
          <Button
            variant="outline"
            aria-label="Tentar novamente o carregamento dos pedidos"
            onClick={() => void onRetry()}
          >
            Tentar novamente
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

function OrdersEmptyState({ search }: { search?: string }) {
  const navigate = useNavigate();

  return (
    <Card className="border-2 border-dashed bg-muted/30">
      <CardContent className="flex flex-col items-center justify-center py-16 text-center">
        <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-primary/5">
          <Package className="h-10 w-10 text-primary/40" />
        </div>
        <h3 className="mb-2 font-display text-xl font-semibold text-foreground">
          {search ? 'Nenhum pedido encontrado' : 'Você ainda não tem pedidos'}
        </h3>
        <p className="mb-8 max-w-xs text-sm text-muted-foreground">
          {search
            ? 'Tente ajustar seus filtros para encontrar o que procura.'
            : 'Inicie suas compras explorando nosso catálogo completo de produtos.'}
        </p>
        {!search && (
          <Button onClick={() => navigate('/filtros')} className="gap-2">
            <ShoppingBag className="h-4 w-4" />
            Explorar Catálogo
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
