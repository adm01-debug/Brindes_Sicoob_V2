/**
 * Selo de origem do dado dos painéis de BI de cliente (ADM-34).
 *
 * O BI 360 lê `useClientBI`, que devolve `MOCK_CLIENT_STATS` para o cliente de
 * demonstração. Vários painéis renderizavam o número sem dizer de onde ele vem —
 * no pior caso o vendedor via saúde, risco de churn e pitch calculados sobre
 * histórico inventado e agia em cima disso.
 *
 * Os quatro estados são mutuamente exclusivos e nesta ordem de precedência:
 *   1. simulado      — modo de demonstração; o número não é do cliente;
 *   2. indisponível  — a consulta falhou; não é "cliente sem pedidos";
 *   3. sem pedidos   — consulta ok, histórico vazio;
 *   4. dados reais   — consulta ok, com pedidos.
 *
 * O padrão nasceu em `ClientOverview360`; aqui ele fica num só lugar para que
 * painel novo não volte a omitir a origem.
 */
import { Badge } from "@/components/ui/badge";
import { AlertCircle, Database } from "lucide-react";
import { cn } from "@/lib/utils";

export interface BIDataSourceState {
  isMock: boolean;
  isUnavailable: boolean;
  hasData: boolean;
}

export type BIDataSourceKind = "simulado" | "indisponivel" | "sem-pedidos" | "real";

/** Precedência única, para o selo e para quem precisa decidir sem renderizar. */
export function biDataSourceKind({ isMock, isUnavailable, hasData }: BIDataSourceState): BIDataSourceKind {
  if (isMock) return "simulado";
  if (isUnavailable) return "indisponivel";
  if (!hasData) return "sem-pedidos";
  return "real";
}

const ROTULO: Record<BIDataSourceKind, string> = {
  simulado: "Dados simulados",
  indisponivel: "Histórico indisponível",
  "sem-pedidos": "Sem pedidos no histórico",
  real: "Dados dos pedidos",
};

interface Props extends BIDataSourceState {
  className?: string;
  /** Oculta o selo no caminho de dado real, onde ele é só ruído visual. */
  somenteQuandoRelevante?: boolean;
}

export function BIDataSourceBadge({
  isMock,
  isUnavailable,
  hasData,
  className,
  somenteQuandoRelevante = false,
}: Props) {
  const kind = biDataSourceKind({ isMock, isUnavailable, hasData });
  if (somenteQuandoRelevante && kind === "real") return null;

  const variant = kind === "indisponivel" ? "destructive" : kind === "real" ? "outline" : "secondary";
  const Icon = kind === "indisponivel" ? AlertCircle : Database;

  return (
    <Badge
      variant={variant}
      data-testid="bi-data-source-badge"
      data-source={kind}
      className={cn("gap-1 text-[10px]", kind === "real" && "border-success/50 text-success", className)}
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
      {ROTULO[kind]}
    </Badge>
  );
}
