import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PageSEO } from "@/components/seo/PageSEO";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { TrendingDown, TrendingUp, Minus, Activity } from "lucide-react";
import {
  METRICAS_DE_DIVIDA,
  montarSeries,
  semanaDe,
  technicalDebtService,
  type MetricaDeDivida,
  type Tendencia,
} from "@/services/sicoob/technicalDebtService";

const CORES_DA_TENDENCIA: Record<Tendencia, string> = {
  melhorou: "text-emerald-600",
  piorou: "text-destructive",
  estavel: "text-muted-foreground",
  sem_referencia: "text-muted-foreground",
};

const ICONE_DA_TENDENCIA: Record<Tendencia, typeof Minus> = {
  melhorou: TrendingDown,
  piorou: TrendingUp,
  estavel: Minus,
  sem_referencia: Minus,
};

const ROTULO_DA_TENDENCIA: Record<Tendencia, string> = {
  melhorou: "Melhorou",
  piorou: "Piorou",
  estavel: "Estável",
  sem_referencia: "Sem referência",
};

function TendenciaBadge({ tendencia }: { tendencia: Tendencia }) {
  const Icone = ICONE_DA_TENDENCIA[tendencia];
  return (
    <Badge variant="outline" className={`gap-1 ${CORES_DA_TENDENCIA[tendencia]}`}>
      <Icone className="h-3 w-3" /> {ROTULO_DA_TENDENCIA[tendencia]}
    </Badge>
  );
}

/** Sparkline simples em SVG — evita dependencia de biblioteca de grafico. */
function Sparkline({ valores }: { valores: number[] }) {
  if (valores.length < 2) return <span className="text-xs text-muted-foreground">Sem histórico</span>;
  const max = Math.max(...valores);
  const min = Math.min(...valores);
  const faixa = max - min || 1;
  const pontos = valores
    .map((v, i) => {
      const x = (i / (valores.length - 1)) * 100;
      const y = 24 - ((v - min) / faixa) * 24;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg viewBox="0 0 100 24" className="h-6 w-24" preserveAspectRatio="none" aria-hidden>
      <polyline points={pontos} fill="none" stroke="currentColor" strokeWidth="1.5" className="text-primary" />
    </svg>
  );
}

function formatarValor(valor: number | null, metrica: MetricaDeDivida): string {
  if (valor === null) return "—";
  return metrica === "cobertura_percentual" ? `${valor.toFixed(1)}%` : String(valor);
}

function RegistroDaSemana({ semana }: { semana: string }) {
  const queryClient = useQueryClient();
  const [valores, setValores] = useState<Record<string, string>>({});

  const salvar = useMutation({
    mutationFn: async () => {
      const preenchidas = METRICAS_DE_DIVIDA.filter(({ chave }) => (valores[chave] ?? "").trim() !== "");
      if (preenchidas.length === 0) throw new Error("Preencha ao menos uma métrica.");
      for (const { chave } of preenchidas) {
        const numero = Number((valores[chave] ?? "").replace(",", "."));
        if (!Number.isFinite(numero) || numero < 0) throw new Error(`Valor inválido em "${chave}".`);
        await technicalDebtService.registrar({ semana, metrica: chave, valor: numero, meta: null });
      }
      return preenchidas.length;
    },
    onSuccess: (n) => {
      toast.success(`${n} métrica(s) registrada(s) na semana ${semana}.`);
      setValores({});
      void queryClient.invalidateQueries({ queryKey: ["divida-tecnica"] });
    },
    onError: (error: Error) => toast.error(error.message || "Falha ao registrar."),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Registrar a semana {semana}</CardTitle>
        <CardDescription>
          Os números do CI e do inventário desta semana. Refazer a mesma semana substitui, não duplica.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {METRICAS_DE_DIVIDA.map(({ chave, rotulo }) => (
            <div key={chave} className="space-y-1">
              <Label htmlFor={`metrica-${chave}`} className="text-xs">{rotulo}</Label>
              <Input
                id={`metrica-${chave}`}
                inputMode="decimal"
                value={valores[chave] ?? ""}
                onChange={(e) => setValores((prev) => ({ ...prev, [chave]: e.target.value }))}
                placeholder="—"
              />
            </div>
          ))}
        </div>
        <Button onClick={() => salvar.mutate()} disabled={salvar.isPending}>
          {salvar.isPending ? "Salvando..." : "Salvar semana"}
        </Button>
      </CardContent>
    </Card>
  );
}

export default function AdminDividaTecnicaPage() {
  const semanaAtual = useMemo(() => semanaDe(new Date()), []);
  const { data: fotos, isLoading, error } = useQuery({
    queryKey: ["divida-tecnica"],
    queryFn: () => technicalDebtService.listarSemanas(26),
  });

  const series = useMemo(() => montarSeries(fotos ?? []), [fotos]);

  return (
    <>
      <PageSEO title="Dívida técnica" description="Tendência semanal da qualidade do sistema." />
      <div className="container mx-auto max-w-5xl space-y-6 p-4 md:p-6">
        <div>
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <Activity className="h-6 w-6" /> Dívida técnica
          </h1>
          <p className="text-sm text-muted-foreground">
            A qualidade está melhorando ou piorando? Cada linha compara a última semana com a anterior.
          </p>
        </div>

        {isLoading ? (
          <Skeleton className="h-48 w-full" />
        ) : error ? (
          <p className="text-sm text-destructive">Não foi possível carregar as métricas.</p>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Tendência</CardTitle>
              <CardDescription>Últimas 26 semanas registradas.</CardDescription>
            </CardHeader>
            <CardContent className="divide-y">
              {series.map((serie) => (
                <div key={serie.metrica} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                  <div className="min-w-[180px] flex-1">
                    <p className="text-sm font-medium">{serie.rotulo}</p>
                    <p className="text-xs text-muted-foreground">
                      {serie.anterior === null ? "Primeira medição" : `Antes: ${formatarValor(serie.anterior, serie.metrica)}`}
                      {serie.variacao !== null && serie.variacao !== 0 ? ` · ${serie.variacao > 0 ? "+" : ""}${serie.variacao.toFixed(1)}` : ""}
                    </p>
                  </div>
                  <span className="w-16 text-right font-mono text-sm">{formatarValor(serie.atual, serie.metrica)}</span>
                  <Sparkline valores={serie.historico.map((h) => h.valor)} />
                  <TendenciaBadge tendencia={serie.tendencia} />
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        <RegistroDaSemana semana={semanaAtual} />
      </div>
    </>
  );
}
