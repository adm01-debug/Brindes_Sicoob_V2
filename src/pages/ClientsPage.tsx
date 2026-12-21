import { useEffect, useState } from "react";
import { sortClients, CLIENT_SORT_LABELS, type ClientSort } from "@/lib/crm/client-sort";
// import { MainLayout } from "@/components/layout/MainLayout";
import { PageSEO } from "@/components/seo/PageSEO";
import { Users, Search, TrendingUp, DollarSign, Sparkles, Target, Download, ChevronLeft, ChevronRight, MapPin, FileText, UserPlus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel
} from "@/components/ui/dropdown-menu";
import { useNavigate } from "react-router-dom";
import { useCrmClientsPage, fetchAllCrmCompanies, type CrmClientsPageResult } from "@/hooks/useCrmCompanies";
import { useClientsPortfolioKpis } from "@/hooks/useClientsPortfolioKpis";
import { ClientCard } from "@/components/clients/ClientCard";
import { getCompanyDisplayName } from "@/types/crm";
import { 
  Breadcrumb, 
  BreadcrumbItem, 
  BreadcrumbLink, 
  BreadcrumbList, 
  BreadcrumbPage, 
  BreadcrumbSeparator 
} from "@/components/ui/breadcrumb";

/** Retenção: dos clientes da janela anterior, quantos voltaram. Sem janela
 *  anterior não há taxa — "—" em vez de 0% ou 100%. */
function formatarRetencao(valor: number | null): string {
  return valor === null ? "—" : `${valor}%`;
}

function formatarTicket(valor: number | null): string {
  if (valor === null) return "—";
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  }).format(valor);
}

type KpisQuery = ReturnType<typeof useClientsPortfolioKpis>;

/** Valores dos cartões, já formatados; "—" quando a medição não chegou. */
function valoresDosKpis(kpisQuery: KpisQuery) {
  const dados = kpisQuery.data;
  return {
    compraramNoMes: dados ? String(dados.clientesComPedidoNoMes) : "—",
    primeiraCompra: dados ? String(dados.primeiraCompraNoMes) : "—",
    ticket: formatarTicket(dados?.ticketMedio ?? null),
    retencao: formatarRetencao(dados?.retencaoPercentual ?? null),
    janelaDias: dados?.janelaDias ?? 90,
  };
}

function montarKpis(
  totalClientes: number,
  carregandoLista: boolean,
  kpisQuery: KpisQuery,
  medidos?: CrmClientsPageResult["kpis"],
) {
  const valores = valoresDosKpis(kpisQuery);
  // Indicadores medidos, no escopo de visibilidade do usuário. "Novos no mês" e
  // "taxa de retenção" saíram da tela: o primeiro exige a data de cadastro da
  // empresa, que o contrato do CRM não projeta, e o segundo exige uma definição
  // de negócio que não existe no repositório. Eram os dois números digitados à
  // mão aqui ("12" e "94%"), lidos por supervisão como se fossem medição.
  return [
    {
      label: "Total Clientes",
      value: String(totalClientes),
      icon: Users,
      color: "text-blue-500",
      bg: "bg-blue-500/10",
      carregando: carregandoLista,
    },
    {
      label: "Compraram no mês",
      value: valores.compraramNoMes,
      icon: TrendingUp,
      color: "text-emerald-500",
      bg: "bg-emerald-500/10",
      carregando: kpisQuery.isLoading,
    },
    {
      label: "1ª compra no mês",
      value: valores.primeiraCompra,
      icon: Sparkles,
      color: "text-sky-500",
      bg: "bg-sky-500/10",
      carregando: kpisQuery.isLoading,
    },
    {
      label: `Ticket médio (${valores.janelaDias} dias)`,
      value: valores.ticket,
      icon: DollarSign,
      color: "text-amber-500",
      bg: "bg-amber-500/10",
      carregando: kpisQuery.isLoading,
    },
    {
      label: `Retenção (${valores.janelaDias} dias)`,
      value: valores.retencao,
      icon: Target,
      color: "text-purple-500",
      bg: "bg-purple-500/10",
      carregando: kpisQuery.isLoading,
    },
    // Contagens medidas pelo CRM (`count: "exact"`). Só entram quando a página
    // respondeu: sem contagem exata a tela mostraria zero como se fosse medição.
    ...(medidos
      ? [
          {
            label: "Novos no mês",
            value: String(medidos.newThisMonth),
            icon: UserPlus,
            color: "text-indigo-500",
            bg: "bg-indigo-500/10",
            carregando: false,
          },
          {
            label: "Com localização",
            value: String(medidos.withLocation),
            icon: MapPin,
            color: "text-teal-500",
            bg: "bg-teal-500/10",
            carregando: false,
          },
          {
            label: "Com CNPJ",
            value: String(medidos.withCnpj),
            icon: FileText,
            color: "text-slate-500",
            bg: "bg-slate-500/10",
            carregando: false,
          },
        ]
      : []),
  ];
}

/** Estados da lista: carregando, CRM indisponível, base vazia e as fichas. */
function ClientsListSection({
  isLoading,
  crmIndisponivel,
  filteredCount,
  search,
  clients,
  onRetry,
  onOpenClient,
}: {
  isLoading: boolean;
  crmIndisponivel: boolean;
  filteredCount: number;
  search: string;
  clients: Parameters<typeof ClientCard>[0]["client"][];
  onRetry: () => void;
  onOpenClient: (id: string) => void;
}) {
  if (isLoading) return <ClientsLoadingGrid />;
  if (crmIndisponivel) return <CrmUnavailableCard onRetry={onRetry} />;
  if (filteredCount === 0) return <ClientsEmptyCard search={search} />;
  return (
    <div className="grid gap-4 sm:grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
      {clients.map((client) => (
        <ClientCard key={client.id} client={client} onClick={() => onOpenClient(client.id)} />
      ))}
    </div>
  );
}

function ClientsLoadingGrid() {
  return (
    <div className="grid gap-4 sm:grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <Card key={i} className="h-[120px] overflow-hidden border-none shadow-sm">
          <CardContent className="p-0 h-full flex items-center px-4 gap-4">
            <Skeleton className="h-14 w-14 rounded-2xl" />
            <div className="space-y-2 flex-1">
              <Skeleton className="h-5 w-[140px]" />
              <Skeleton className="h-4 w-[100px]" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function CrmUnavailableCard({ onRetry }: { onRetry: () => void }) {
  return (
    <Card className="border-dashed border-2 border-destructive/30 bg-transparent">
      <CardContent className="flex flex-col items-center justify-center py-24 text-center">
        <div className="p-4 bg-destructive/10 rounded-full mb-4">
          <Users className="h-12 w-12 text-destructive/40" />
        </div>
        <h3 className="font-display text-xl font-semibold text-foreground mb-2">
          Não foi possível consultar o CRM
        </h3>
        <p className="text-muted-foreground text-sm max-w-sm">
          A base de clientes não carregou. Nenhum número é exibido para não apresentar dado incompleto como real.
        </p>
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          Tentar novamente
        </Button>
      </CardContent>
    </Card>
  );
}

function ClientsEmptyCard({ search }: { search: string }) {
  const temBusca = search.trim().length > 0;
  return (
    <Card className="border-dashed border-2 bg-transparent">
      <CardContent className="flex flex-col items-center justify-center py-24 text-center">
        <div className="p-4 bg-muted/20 rounded-full mb-4">
          <Users className="h-12 w-12 text-muted-foreground/30" />
        </div>
        <h3 className="font-display text-xl font-semibold text-foreground mb-2">
          {temBusca ? "Nenhum cliente encontrado" : "Sua base está vazia"}
        </h3>
        <p className="text-muted-foreground text-sm max-w-sm">
          {temBusca
            ? `Não encontramos resultados para "${search}". Verifique a ortografia ou tente termos mais genéricos.`
            : "Comece adicionando seu primeiro cliente para gerenciar pedidos e analisar indicadores."}
        </p>
        {/* A base de clientes vem do CRM externo (somente leitura aqui):
            botão de cadastro nesta tela prometeria algo que não existe. */}
      </CardContent>
    </Card>
  );
}

function ClientsPagination({
  visivel,
  pageIndex,
  totalPages,
  filteredCount,
  onPage,
}: {
  visivel: boolean;
  pageIndex: number;
  totalPages: number;
  filteredCount: number;
  onPage: (updater: (atual: number) => number) => void;
}) {
  if (!visivel) return null;
  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
      <p className="text-sm text-muted-foreground">
        {pageIndex * 100 + 1}–{Math.min((pageIndex + 1) * 100, filteredCount)} de {filteredCount} clientes
      </p>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          className="gap-1"
          onClick={() => onPage((atual) => Math.max(0, atual - 1))}
          disabled={pageIndex === 0}
        >
          <ChevronLeft className="h-4 w-4" />
          Anterior
        </Button>
        <span className="text-sm text-muted-foreground">
          Página {pageIndex + 1} de {totalPages}
        </span>
        <Button
          variant="outline"
          size="sm"
          className="gap-1"
          onClick={() => onPage((atual) => Math.min(totalPages - 1, atual + 1))}
          disabled={pageIndex >= totalPages - 1}
        >
          Próxima
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

/** Exporta a base filtrada inteira, não só a página visível. `fetchAllCrmCompanies`
 *  recusa acima de 10.000 registros em vez de entregar planilha parcial. */
async function exportarBaseDeClientes(search: string, sort: ClientSort) {
  try {
    const todas = await fetchAllCrmCompanies({ is_customer: true });
    const termo = search.trim().toLowerCase();
    const recorte = termo ? todas.filter((c) => correspondeAoTermo(c, termo)) : todas;
    const { exportToExcel } = await import('@/utils/excelExport');
    const mod = await import('@/lib/crm/client-export');
    exportToExcel({
      filename: 'clientes',
      columns: mod.CLIENT_EXPORT_COLUMNS.map((key) => ({ key, header: key })),
      data: mod.buildClientExportRows(sortClients(recorte, sort)),
    });
  } catch (erro) {
    const { toast } = await import('sonner');
    toast.error(erro instanceof Error ? erro.message : 'Não foi possível exportar a base de clientes.');
  }
}

function correspondeAoTermo(cliente: Parameters<typeof getCompanyDisplayName>[0], termo: string): boolean {
  return (
    getCompanyDisplayName(cliente).toLowerCase().includes(termo) ||
    (cliente.cnpj ?? "").toLowerCase().includes(termo) ||
    (cliente.cidade ?? "").toLowerCase().includes(termo)
  );
}

/** Deriva a visão da página: página atual, KPIs e as flags de estado. Um único
 *  ponto para as guardas de "CRM fora do ar não é base vazia". */
function contagensDaPagina(pagina: CrmClientsPageResult | undefined) {
  return {
    clients: pagina?.clients ?? [],
    filteredCount: pagina?.filteredCount ?? 0,
    totalPages: pagina?.totalPages ?? 1,
    totalCount: pagina?.kpis.totalCount ?? 0,
  };
}

function derivarVisaoDaLista({
  pagina,
  isLoading,
  isError,
  kpisQuery,
  sort,
}: {
  pagina: CrmClientsPageResult | undefined;
  isLoading: boolean;
  isError: boolean;
  kpisQuery: KpisQuery;
  sort: ClientSort;
}) {
  const crmIndisponivel = isError && !isLoading;
  const { clients, filteredCount, totalPages, totalCount } = contagensDaPagina(pagina);
  const kpis = montarKpis(totalCount, isLoading, kpisQuery, pagina?.kpis);
  // `volume`/`lastOrder` dependem do histórico de compras, que o contrato da
  // empresa não projeta: esses critérios refinam a página atual.
  const clientsOrdenados = sortClients(clients, sort);
  return {
    clients: clientsOrdenados,
    kpis: crmIndisponivel ? [] : kpis,
    crmIndisponivel,
    filteredCount,
    totalPages,
    exportarDesabilitado: filteredCount === 0 || isLoading,
    paginacaoVisivel: !isLoading && !crmIndisponivel && filteredCount > 0 && totalPages > 1,
  };
}

function ClientsKpiSection({ kpis }: { kpis: ReturnType<typeof montarKpis> }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
      {kpis.map((kpi, idx) => (
        <Card key={idx} className="border-none shadow-sm bg-card/50 backdrop-blur-sm overflow-hidden group hover:shadow-md transition-all duration-300">
          <CardContent className="p-5 flex items-center gap-4">
            <div className={`p-3 rounded-2xl ${kpi.bg} ${kpi.color} transition-transform group-hover:scale-110 duration-300`}>
              <kpi.icon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{kpi.label}</p>
              <p className="text-2xl font-bold font-display text-foreground">{kpi.carregando ? "..." : kpi.value}</p>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function ClientsToolbar({
  exportarDesabilitado,
  onExportar,
  sort,
  onSortChange,
}: {
  exportarDesabilitado: boolean;
  onExportar: () => void;
  sort: ClientSort;
  onSortChange: (sort: ClientSort) => void;
}) {
  return (
    <div className="flex items-center gap-2 w-full sm:w-auto">
      <Button
        variant="outline"
        size="sm"
        className="gap-2"
        onClick={onExportar}
        disabled={exportarDesabilitado}
        title="Exportar a lista filtrada para Excel"
      >
        <Download className="h-4 w-4" />
        Exportar Excel
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground hover:text-foreground">
            Ordenar por: <span className="font-semibold text-foreground">{CLIENT_SORT_LABELS[sort]}</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuLabel>Critério</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {(Object.keys(CLIENT_SORT_LABELS) as ClientSort[]).map((option) => (
            <DropdownMenuItem key={option} onClick={() => onSortChange(option)}>
              {CLIENT_SORT_LABELS[option]}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

export default function ClientsPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<ClientSort>("name");
  const [pageIndex, setPageIndex] = useState(0);
  // A busca roda no bridge (`search.columns`): a tela não baixa a base inteira
  // para filtrar 200 registros e chamar isso de lista de clientes.
  const { data: pagina, isLoading, isError, refetch } = useCrmClientsPage({ pageIndex, search, sortMode: sort });
  const kpisQuery = useClientsPortfolioKpis();

  useEffect(() => {
    setPageIndex(0);
  }, [search, sort]);

  // `totalPages` encolhe quando cliente sai da base (remoção, ou filtro que o
  // bridge aplica no servidor) e o índice ficava fora de faixa: a lista voltava
  // vazia, o rodapé dizia "Página 3 de 2" e "Próxima" ficava desabilitada — sem
  // caminho de volta além de clicar "Anterior". Só reage com página carregada:
  // durante o refetch `pagina` é `undefined` e o padrão `totalPages: 1` jogaria
  // o usuário na primeira página a cada troca de página.
  useEffect(() => {
    if (!pagina) return;
    const ultimaPagina = pagina.totalPages - 1;
    if (ultimaPagina >= 0 && pageIndex > ultimaPagina) setPageIndex(ultimaPagina);
  }, [pagina, pageIndex]);

  const visao = derivarVisaoDaLista({ pagina, isLoading, isError, kpisQuery, sort });

  // Exporta a base filtrada inteira, não só a página visível. `fetchAllCrmCompanies`
  // recusa acima de 10.000 registros em vez de entregar planilha parcial.
  const exportarClientes = () => exportarBaseDeClientes(search, sort);

  return (
    <>
      <PageSEO
        title="Gestão de Clientes | 10/10 CRM"
        description="Gestão de clientes com visão 360° de pedidos, ticket médio e LTV."
        path="/clientes"
      />
      
      <div className="w-full max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 pb-24 md:pb-12 animate-in fade-in duration-500">
        
        {/* Header & Breadcrumb */}
        <div data-tour="clients" className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <Breadcrumb className="mb-2">
              <BreadcrumbList>
                <BreadcrumbItem>
                  <BreadcrumbLink onClick={() => navigate("/")} className="cursor-pointer">Início</BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbPage>Clientes</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
            <h1 className="text-3xl font-bold font-display tracking-tight text-foreground flex items-center gap-3">
              <div className="p-2 bg-primary/10 rounded-xl">
                <Users className="h-7 w-7 text-primary" />
              </div>
              Gestão de Clientes
            </h1>
            <p className="text-muted-foreground text-sm mt-1 max-w-2xl">
              Gerencie sua base de clientes, analise comportamentos de compra e acompanhe o crescimento do seu ecossistema comercial.
            </p>
          </div>
          
          <div className="flex items-center gap-2">
          </div>
        </div>

        <ClientsKpiSection kpis={visao.kpis} />


        {/* Search and List Header */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
            <div className="relative w-full sm:max-w-md group">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
              <Input
                placeholder="Buscar por nome, CNPJ ou cidade..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-11 h-11 bg-background/50 border-muted-foreground/20 focus-visible:ring-primary shadow-sm"
              />
            </div>
            
            <ClientsToolbar
              exportarDesabilitado={visao.exportarDesabilitado}
              onExportar={exportarClientes}
              sort={sort}
              onSortChange={setSort}
            />
          </div>

          <ClientsListSection
            isLoading={isLoading}
            crmIndisponivel={visao.crmIndisponivel}
            filteredCount={visao.filteredCount}
            search={search}
            clients={visao.clients}
            onRetry={() => void refetch()}
            onOpenClient={(id) => navigate(`/clientes/${id}`)}
          />

          <ClientsPagination
            visivel={visao.paginacaoVisivel}
            pageIndex={pageIndex}
            totalPages={visao.totalPages}
            filteredCount={visao.filteredCount}
            onPage={setPageIndex}
          />
        </div>
      </div>
    </>
  );
}
