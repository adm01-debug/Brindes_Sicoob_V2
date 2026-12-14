import type { ExternalTechnique } from "@/types/external-db";
import { type ReactNode, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { invokeExternalDb } from "@/lib/external-db";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { 
  Clock, 
  Palette, 
  Info, 
  ChevronDown, 
  ChevronUp,
  Zap,
  AlertTriangle,
  CheckCircle2,
  DollarSign,
  Package,
  Search,
  Filter,
  X,
  Sparkles
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useTechniqueRecommendations, type TechniqueRecommendation } from "@/hooks/useTechniqueRecommendations";
import type { Product as RecommendationProduct, Technique as LegacyTechnique } from "@/types/simulation";

interface Technique {
  id: string;
  code: string | null;
  name: string;
  description: string | null;
  setup_cost: number | null;
  unit_cost: number | null;
  min_quantity: number | null;
  estimated_days: number | null;
  is_active: boolean;
}

interface TechniqueSLACardProps {
  productId?: string;
  /** Produto em tela: habilita as recomendacoes por material/categoria. */
  product?: RecommendationProduct | null;
  onSelectTechnique?: (technique: Technique) => void;
  selectedTechniqueId?: string;
  quantity?: number;
  className?: string;
}

function getSLAColor(days: number | null): { color: string; label: string; icon: ReactNode } {
  if (!days) return { color: "bg-muted", label: "Não informado", icon: <Info className="h-3 w-3" /> };
  if (days <= 3) return { color: "bg-primary", label: "Entrega Rápida", icon: <Zap className="h-3 w-3" /> };
  if (days <= 7) return { color: "bg-warning", label: "Prazo Normal", icon: <Clock className="h-3 w-3" /> };
  return { color: "bg-destructive", label: "Prazo Estendido", icon: <AlertTriangle className="h-3 w-3" /> };
}

function formatCurrency(value: number | null): string {
  if (!value) return "—";
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
}

function calculateTotalCost(technique: Technique, quantity: number): number {
  const setup = technique.setup_cost || 0;
  const unit = technique.unit_cost || 0;
  return setup + (unit * quantity);
}

type SortMode = "sla" | "cost";

function sortTechniques(techniques: Technique[], sortBy: SortMode, quantity: number) {
  const sorted = [...techniques];
  if (sortBy === "sla") return sorted.sort((left, right) => (left.estimated_days || 999) - (right.estimated_days || 999));
  return sorted.sort((left, right) => calculateTotalCost(left, quantity) - calculateTotalCost(right, quantity));
}

type SLAFilter = "all" | "express" | "standard" | "extended";

const PRICE_CEILING = 1000;

const SLA_OPTIONS: { value: SLAFilter; label: string; icon: ReactNode }[] = [
  { value: "all", label: "Todos", icon: <Palette className="h-3 w-3" /> },
  { value: "express", label: "Até 3 dias", icon: <Zap className="h-3 w-3" /> },
  { value: "standard", label: "4 a 7 dias", icon: <Clock className="h-3 w-3" /> },
  { value: "extended", label: "8 dias ou mais", icon: <AlertTriangle className="h-3 w-3" /> },
];

function formatPriceBound(value: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(value);
}

function matchesSearch(technique: Technique, query: string) {
  if (!query) return true;
  const search = query.trim().toLowerCase();
  return technique.name.toLowerCase().includes(search)
    || Boolean(technique.code?.toLowerCase().includes(search))
    || Boolean(technique.description?.toLowerCase().includes(search));
}

function matchesSla(technique: Technique, filter: SLAFilter) {
  if (filter === "all") return true;
  const days = technique.estimated_days || 999;
  if (filter === "express") return days <= 3;
  if (filter === "standard") return days >= 4 && days <= 7;
  return days >= 8;
}

function matchesPrice(technique: Technique, quantity: number, range: [number, number]) {
  const total = calculateTotalCost(technique, quantity);
  return total >= range[0] && (range[1] >= PRICE_CEILING || total <= range[1]);
}

interface TechniqueFiltersProps {
  query: string;
  setQuery: (value: string) => void;
  sla: SLAFilter;
  setSla: (value: SLAFilter) => void;
  priceRange: [number, number];
  setPriceRange: (value: [number, number]) => void;
  quantity: number;
  activeCount: number;
  onClear: () => void;
}

function TechniqueFilters({ query, setQuery, sla, setSla, priceRange, setPriceRange, quantity, activeCount, onClear }: TechniqueFiltersProps) {
  return <div className="px-6 pb-4 space-y-3">
    <div className="relative">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
      <Input placeholder="Buscar técnica por nome, código ou descrição..." value={query} onChange={(event) => setQuery(event.target.value)} className="pl-9 pr-9" />
      {query && <Button variant="ghost" size="sm" className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7 p-0" onClick={() => setQuery("")} aria-label="Limpar busca"><X className="h-4 w-4" /></Button>}
    </div>
    <div className="flex flex-wrap items-center gap-2">
      {SLA_OPTIONS.map((option) => <Button key={option.value} variant={sla === option.value ? "default" : "outline"} size="sm" className="h-8" onClick={() => setSla(option.value)}>{option.icon}<span className="ml-1">{option.label}</span></Button>)}
      {activeCount > 0 && <Button variant="ghost" size="sm" className="h-8 text-muted-foreground hover:text-destructive" onClick={onClear}><X className="h-3 w-3 mr-1" />Limpar filtros ({activeCount})</Button>}
    </div>
    <div>
      <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
        <span className="flex items-center gap-1"><Filter className="h-3 w-3" />Custo total p/ {quantity} un.</span>
        <span>{formatPriceBound(priceRange[0])} a {priceRange[1] >= PRICE_CEILING ? `${formatPriceBound(PRICE_CEILING)}+` : formatPriceBound(priceRange[1])}</span>
      </div>
      <Slider value={priceRange} onValueChange={(value) => setPriceRange(value as [number, number])} max={PRICE_CEILING} step={50} />
    </div>
  </div>;
}

function NoMatchesCard({ onClear }: { onClear: () => void }) {
  return <CardContent className="py-8"><div className="text-center text-muted-foreground"><Palette className="h-10 w-10 mx-auto mb-3 opacity-50" /><p className="text-sm">Nenhuma técnica atende aos filtros</p><Button variant="link" size="sm" className="mt-1" onClick={onClear}>Limpar filtros</Button></div></CardContent>;
}

function LoadingCard({ className }: { className?: string }) {
  return <Card className={className}><CardHeader className="pb-3"><Skeleton className="h-6 w-48" /><Skeleton className="h-4 w-64" /></CardHeader><CardContent className="space-y-3">{[1, 2, 3].map((item) => <Skeleton key={item} className="h-24 w-full" />)}</CardContent></Card>;
}

function EmptyCard({ className }: { className?: string }) {
  return <Card className={className}><CardContent className="py-8"><div className="text-center text-muted-foreground"><Palette className="h-12 w-12 mx-auto mb-4 opacity-50" /><p>Nenhuma técnica disponível</p></div></CardContent></Card>;
}

function TechniqueHeader({ sortBy, setSortBy, expanded, toggle }: { sortBy: SortMode; setSortBy: (mode: SortMode) => void; expanded: boolean; toggle: () => void }) {
  return <CardHeader className="pb-3"><div className="flex items-center justify-between"><div><CardTitle className="flex items-center gap-2 text-lg"><Palette className="h-5 w-5 text-primary" />Técnicas de Gravação</CardTitle><CardDescription>Selecione a técnica de personalização com base no prazo e custo</CardDescription></div><div className="flex items-center gap-2"><div className="flex bg-muted rounded-lg p-1"><Button variant={sortBy === "sla" ? "secondary" : "ghost"} size="sm" className="h-7 px-2 text-xs" onClick={() => setSortBy("sla")}><Clock className="h-3 w-3 mr-1" />Prazo</Button><Button variant={sortBy === "cost" ? "secondary" : "ghost"} size="sm" className="h-7 px-2 text-xs" onClick={() => setSortBy("cost")}><DollarSign className="h-3 w-3 mr-1" />Custo</Button></div><Button variant="ghost" size="sm" onClick={toggle}>{expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}</Button></div></div></CardHeader>;
}

/** Converte a tecnica do catalogo externo no contrato legado do recomendador.
 *  Campo ausente vira Infinity para nao gerar motivo de recomendacao falso. */
function toLegacyTechnique(technique: Technique): LegacyTechnique {
  return {
    id: technique.id,
    code: technique.code ?? "",
    name: technique.name,
    description: technique.description,
    unit_cost: technique.unit_cost ?? Number.POSITIVE_INFINITY,
    setup_cost: technique.setup_cost ?? Number.POSITIVE_INFINITY,
    estimated_days: technique.estimated_days ?? Number.POSITIVE_INFINITY,
    min_quantity: technique.min_quantity ?? 0,
  };
}

function RecommendedBadge({ recommendation }: { recommendation?: TechniqueRecommendation }) {
  if (!recommendation?.isRecommended) return null;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge className="text-xs gap-1"><Sparkles className="h-3 w-3" />Recomendada</Badge>
      </TooltipTrigger>
      <TooltipContent><p>{recommendation.recommendationReason}</p></TooltipContent>
    </Tooltip>
  );
}

function MinimumQuantity({ technique, quantity, minQtyMet }: { technique: Technique; quantity: number; minQtyMet: boolean }) {
  if (!technique.min_quantity) return null;
  const message = minQtyMet ? "Quantidade mínima atendida" : `Quantidade mínima não atingida (${quantity}/${technique.min_quantity})`;
  return <Tooltip><TooltipTrigger asChild><span className={cn("flex items-center gap-1 text-muted-foreground", !minQtyMet && "text-destructive")}><Package className="h-3 w-3" />Mín. {technique.min_quantity} un.</span></TooltipTrigger><TooltipContent><p>{message}</p></TooltipContent></Tooltip>;
}

function TechniqueSLA({ technique }: { technique: Technique }) {
  if (!technique.estimated_days) return null;
  const sla = getSLAColor(technique.estimated_days);
  return <div className="mt-3"><div className="flex items-center justify-between text-xs text-muted-foreground mb-1"><span>SLA de Entrega</span><span>{sla.label}</span></div><Progress value={Math.max(10, 100 - technique.estimated_days * 10)} className="h-1.5" /></div>;
}

function TechniqueRow({ technique, quantity, selected, onSelect, recommendation }: { technique: Technique; quantity: number; selected: boolean; onSelect?: (technique: Technique) => void; recommendation?: TechniqueRecommendation }) {
  const sla = getSLAColor(technique.estimated_days);
  const minQtyMet = !technique.min_quantity || quantity >= technique.min_quantity;
  const handleSelect = () => { if (minQtyMet) onSelect?.(technique); };
  return <TooltipProvider><div className={cn("relative border rounded-lg p-4 transition-all cursor-pointer hover:shadow-md", selected ? "border-primary bg-primary/5 shadow-sm" : "border-border hover:border-primary/50", !minQtyMet && "opacity-60")} onClick={handleSelect}>{selected && <div className="absolute top-2 right-2"><CheckCircle2 className="h-5 w-5 text-primary" /></div>}<div className="flex items-start justify-between gap-4"><div className="flex-1 min-w-0"><div className="flex items-center gap-2 mb-1"><h4 className="font-semibold text-foreground">{technique.name}</h4>{technique.code && <Badge variant="outline" className="text-xs font-mono">{technique.code}</Badge>}<RecommendedBadge recommendation={recommendation} /></div>{technique.description && <p className="text-sm text-muted-foreground line-clamp-2 mb-3">{technique.description}</p>}<div className="flex flex-wrap items-center gap-3 text-sm"><Tooltip><TooltipTrigger asChild><Badge variant="secondary" className={cn("gap-1", sla.color, "text-primary-foreground")}>{sla.icon}{technique.estimated_days ? `${technique.estimated_days} dias` : "N/A"}</Badge></TooltipTrigger><TooltipContent><p>Prazo estimado de produção: {sla.label}</p></TooltipContent></Tooltip><MinimumQuantity technique={technique} quantity={quantity} minQtyMet={minQtyMet} /></div></div><div className="text-right shrink-0"><div className="text-lg font-bold text-foreground">{formatCurrency(calculateTotalCost(technique, quantity))}</div><div className="text-xs text-muted-foreground">p/ {quantity} un.</div>{technique.setup_cost ? <div className="text-xs text-muted-foreground mt-1">Setup: {formatCurrency(technique.setup_cost)}</div> : null}</div></div><TechniqueSLA technique={technique} /></div></TooltipProvider>;
}

function TechniqueList({ techniques, quantity, selectedId, onSelect, recommendations, summary }: { techniques: Technique[]; quantity: number; selectedId?: string; onSelect?: (technique: Technique) => void; recommendations: ReadonlyMap<string, TechniqueRecommendation>; summary?: string }) {
  return <CardContent className="space-y-3">{summary && <p className="text-xs text-muted-foreground flex items-center gap-1"><Sparkles className="h-3 w-3 text-primary" />{summary}</p>}{techniques.map((technique) => <TechniqueRow key={technique.id} technique={technique} quantity={quantity} selected={selectedId === technique.id} onSelect={onSelect} recommendation={recommendations.get(technique.id)} />)}<div className="pt-2 border-t"><p className="text-xs text-muted-foreground text-center">💡 Dica: Técnicas com menor prazo podem ter custo adicional para produção expressa</p></div></CardContent>;
}

export function TechniqueSLACard({ productId, product, onSelectTechnique, selectedTechniqueId, quantity = 100, className }: TechniqueSLACardProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const [sortBy, setSortBy] = useState<SortMode>("sla");
  const [searchQuery, setSearchQuery] = useState("");
  const [slaFilter, setSlaFilter] = useState<SLAFilter>("all");
  const [priceRange, setPriceRange] = useState<[number, number]>([0, PRICE_CEILING]);

  const { data: techniques, isLoading } = useQuery({
    queryKey: ["techniques-sla-external", productId],
    queryFn: async () => {
      const result = await invokeExternalDb<Technique>({
        table: "personalization_techniques",
        operation: "select",
        filters: { is_active: true },
        orderBy: { column: "estimated_days", ascending: true },
        limit: 100,
      });
      return (result.records ?? []).map(t => ({
        ...t,
        setup_cost: (t as unknown as ExternalTechnique).setup_price ?? t.setup_cost,
        unit_cost: (t as unknown as ExternalTechnique).handling_price ?? t.unit_cost,
      }));
    },
  });

  const { recommendedTechniques, hasRecommendations, recommendationSummary } = useTechniqueRecommendations(
    techniques?.map(toLegacyTechnique),
    product ?? null,
  );
  const recommendations: ReadonlyMap<string, TechniqueRecommendation> = new Map(
    recommendedTechniques.map((entry) => [entry.id, entry.recommendation]),
  );

  if (isLoading) return <LoadingCard className={className} />;
  if (!techniques?.length) return <EmptyCard className={className} />;
  const activeFiltersCount = Number(Boolean(searchQuery)) + Number(slaFilter !== "all") + Number(priceRange[0] > 0 || priceRange[1] < PRICE_CEILING);
  const clearFilters = () => {
    setSearchQuery("");
    setSlaFilter("all");
    setPriceRange([0, PRICE_CEILING]);
  };
  const filtered = techniques.filter((technique) => matchesSearch(technique, searchQuery) && matchesSla(technique, slaFilter) && matchesPrice(technique, quantity, priceRange));
  const sorted = sortTechniques(filtered, sortBy, quantity);
  return <Card className={className}><TechniqueHeader sortBy={sortBy} setSortBy={setSortBy} expanded={isExpanded} toggle={() => setIsExpanded((value) => !value)} />{isExpanded && <TechniqueFilters query={searchQuery} setQuery={setSearchQuery} sla={slaFilter} setSla={setSlaFilter} priceRange={priceRange} setPriceRange={setPriceRange} quantity={quantity} activeCount={activeFiltersCount} onClear={clearFilters} />}{isExpanded && (sorted.length > 0 ? <TechniqueList techniques={sorted} quantity={quantity} selectedId={selectedTechniqueId} onSelect={onSelectTechnique} recommendations={recommendations} summary={hasRecommendations ? recommendationSummary : undefined} /> : <NoMatchesCard onClear={clearFilters} />)}</Card>;
}
