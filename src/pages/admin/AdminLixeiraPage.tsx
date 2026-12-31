import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PageSEO } from "@/components/seo/PageSEO";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { Trash2, RotateCcw } from "lucide-react";
import {
  DIAS_DE_RETENCAO_DA_LIXEIRA,
  diasNaLixeira,
  quotesTrashService,
  type OrcamentoNaLixeira,
} from "@/services/sicoob/quotesTrashService";

const MOEDA = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const DATA = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });

function LinhaDaLixeira({ item }: { item: OrcamentoNaLixeira }) {
  const queryClient = useQueryClient();
  const restaurar = useMutation({
    mutationFn: () => quotesTrashService.restaurar(item.id),
    onSuccess: () => {
      toast.success(`Orçamento ${item.code ?? item.id} restaurado.`);
      void queryClient.invalidateQueries({ queryKey: ["lixeira-orcamentos"] });
    },
    onError: (error: Error) => toast.error(error.message || "Falha ao restaurar."),
  });

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
      <div className="min-w-[200px] flex-1">
        <p className="text-sm font-medium">
          {item.code ? `Orçamento ${item.code}` : item.id.slice(0, 8)}
          {item.client_name ? ` — ${item.client_name}` : ""}
        </p>
        <p className="text-xs text-muted-foreground">
          Excluído em {DATA.format(new Date(item.deleted_at))} · {diasNaLixeira(item.deleted_at)} dia(s) na lixeira
          {item.seller_name ? ` · ${item.seller_name}` : ""}
        </p>
      </div>
      <span className="w-28 text-right font-mono text-sm">
        {item.total === null ? "—" : MOEDA.format(item.total)}
      </span>
      <Button
        size="sm"
        variant="outline"
        disabled={restaurar.isPending || !item.restaurar_permitido}
        onClick={() => restaurar.mutate()}
      >
        <RotateCcw className="h-4 w-4" /> Restaurar
      </Button>
    </div>
  );
}

export default function AdminLixeiraPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["lixeira-orcamentos"],
    queryFn: () => quotesTrashService.listar(100),
  });

  return (
    <>
      <PageSEO title="Lixeira" description="Orçamentos excluídos que podem ser restaurados." />
      <div className="container mx-auto max-w-4xl space-y-6 p-4 md:p-6">
        <div>
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <Trash2 className="h-6 w-6" /> Lixeira de orçamentos
          </h1>
          <p className="text-sm text-muted-foreground">
            Excluir um orçamento não apaga o registro: ele sai das listas e fica aqui. Restaurar devolve o
            orçamento como estava. Retenção legal de {DIAS_DE_RETENCAO_DA_LIXEIRA / 365} anos.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Itens excluídos</CardTitle>
            <CardDescription>Somente administração vê e restaura.</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-32 w-full" />
            ) : error ? (
              <p className="text-sm text-destructive">Não foi possível carregar a lixeira.</p>
            ) : (data ?? []).length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Nenhum orçamento na lixeira.
              </p>
            ) : (
              <div className="divide-y">
                {(data ?? []).map((item) => (
                  <LinhaDaLixeira key={item.id} item={item} />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
