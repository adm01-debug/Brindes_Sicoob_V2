import { useState } from "react";
// import { MainLayout } from "@/components/layout/MainLayout";
import { PageSEO } from "@/components/seo/PageSEO";
import { Users, Search, Plus, Filter, TrendingUp, DollarSign, Sparkles, Target, Download } from "lucide-react";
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
import { useCrmCompanies } from "@/hooks/useCrmCompanies";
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

function montarKpis(totalClientes: number, carregandoLista: boolean, kpisQuery: KpisQuery) {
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
  ];
}

export default function ClientsPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const { data: clients = [], isLoading } = useCrmCompanies({ is_customer: true });
  const kpisQuery = useClientsPortfolioKpis();

  const filtered = clients.filter((c) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      getCompanyDisplayName(c).toLowerCase().includes(q) ||
      (c.cnpj ?? "").toLowerCase().includes(q) ||
      (c.cidade ?? "").toLowerCase().includes(q)
    );
  });

  const kpis = montarKpis(clients.length, isLoading, kpisQuery);

  const exportarClientes = () => {
    import('@/utils/excelExport').then(({ exportToExcel }) => {
      import('@/lib/crm/client-export').then(({ CLIENT_EXPORT_COLUMNS, buildClientExportRows }) => {
        exportToExcel({
          filename: 'clientes',
          columns: CLIENT_EXPORT_COLUMNS.map((key) => ({ key, header: key })),
          data: buildClientExportRows(filtered),
        });
      });
    });
  };

  return (
    <>
      <PageSEO
        title="Gestão de Clientes | 10/10 CRM"
        description="Gestão de clientes com visão 360° de pedidos, ticket médio e LTV."
        path="/clientes"
      />
      
      <div className="w-full max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 pb-24 md:pb-12 animate-in fade-in duration-500">
        
        {/* Header & Breadcrumb */}
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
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
            <Button variant="outline" size="sm" className="hidden sm:flex gap-2">
              <Filter className="h-4 w-4" /> Filtros Avançados
            </Button>
            <Button size="sm" className="gap-2 shadow-lg shadow-primary/20">
              <Plus className="h-4 w-4" /> Novo Cliente
            </Button>
          </div>
        </div>

        {/* KPIs Section */}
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
            
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Button
                variant="outline"
                size="sm"
                className="gap-2"
                onClick={exportarClientes}
                disabled={filtered.length === 0}
                title="Exportar a lista filtrada para Excel"
              >
                <Download className="h-4 w-4" />
                Exportar Excel
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground hover:text-foreground">
                    Ordenar por: <span className="font-semibold text-foreground">Nome</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuLabel>Critério</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem>Nome (A-Z)</DropdownMenuItem>
                  <DropdownMenuItem>Data de Cadastro</DropdownMenuItem>
                  <DropdownMenuItem>Volume de Compras</DropdownMenuItem>
                  <DropdownMenuItem>Último Pedido</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {isLoading ? (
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
          ) : filtered.length === 0 ? (
            <Card className="border-dashed border-2 bg-transparent">
              <CardContent className="flex flex-col items-center justify-center py-24 text-center">
                <div className="p-4 bg-muted/20 rounded-full mb-4">
                  <Users className="h-12 w-12 text-muted-foreground/30" />
                </div>
                <h3 className="font-display text-xl font-semibold text-foreground mb-2">
                  {search ? "Nenhum cliente encontrado" : "Sua base está vazia"}
                </h3>
                <p className="text-muted-foreground text-sm max-w-sm">
                  {search 
                    ? `Não encontramos resultados para "${search}". Verifique a ortografia ou tente termos mais genéricos.` 
                    : "Comece adicionando seu primeiro cliente para gerenciar pedidos e analisar indicadores."}
                </p>
                {!search && (
                  <Button className="mt-6 gap-2">
                    <Plus className="h-4 w-4" /> Adicionar Primeiro Cliente
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
              {filtered.map((client) => (
                <ClientCard
                  key={client.id}
                  client={client}
                  onClick={() => navigate(`/clientes/${client.id}`)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
