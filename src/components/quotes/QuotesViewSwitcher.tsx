import { useLocation, useNavigate } from "react-router-dom";
import { BarChart3, LayoutGrid, List } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/**
 * Alternador de visão do módulo de orçamentos.
 *
 * Antes, cada visão só oferecia o caminho de volta para a lista: o Quadro e o
 * Painel existiam como rota, mas não havia como chegar neles pela tela.
 */
export const QUOTES_VIEWS = [
  { path: "/orcamentos", label: "Lista", icon: List, hint: "Todos os orçamentos em tabela" },
  { path: "/orcamentos/kanban", label: "Quadro", icon: LayoutGrid, hint: "Orçamentos por etapa do funil" },
  { path: "/orcamentos/dashboard", label: "Painel", icon: BarChart3, hint: "Métricas e taxa de aprovação" },
] as const;

interface QuotesViewSwitcherProps {
  /** Rota atualmente aberta; quando omitida, é lida do router. */
  currentPath?: string;
  className?: string;
}

export function QuotesViewSwitcher({ currentPath, className }: QuotesViewSwitcherProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const activePath = currentPath ?? location.pathname;

  return (
    <div className={cn("flex rounded-lg bg-muted p-1", className)} role="group" aria-label="Visão dos orçamentos">
      {QUOTES_VIEWS.map((view) => {
        const active = activePath === view.path;
        const Icon = view.icon;
        return (
          <Tooltip key={view.path}>
            <TooltipTrigger asChild>
              <Button
                variant={active ? "secondary" : "ghost"}
                size="sm"
                className={cn("h-7 px-2 text-xs", active && "bg-background shadow-sm")}
                aria-current={active ? "page" : undefined}
                onClick={() => {
                  if (!active) navigate(view.path);
                }}
              >
                <Icon className="mr-1 h-3.5 w-3.5" />
                {view.label}
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>{view.hint}</p>
            </TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
}
