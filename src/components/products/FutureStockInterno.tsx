import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { AlertTriangle, Loader2, Plus, Trash2, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import {
  ROTULO_DA_ORIGEM,
  ROTULO_DO_STATUS,
  futureStockService,
  resumirPrevisoes,
  type OrigemDaPrevisao,
  type PrevisaoDeEstoque,
  type StatusDaPrevisao,
} from "@/services/sicoob/futureStockService";

interface Props {
  productId: string;
  productName: string;
  productSku: string;
}

const ORIGENS: OrigemDaPrevisao[] = ["purchase_order", "production", "transfer", "manual"];

const STATUS_QUE_PERMITEM_CANCELAR: StatusDaPrevisao[] = ["pending", "confirmed", "in_transit", "partial"];

function formateData(valor: string): string {
  const data = new Date(valor);
  return Number.isNaN(data.getTime()) ? valor : format(data, "dd/MM/yyyy", { locale: ptBR });
}

function LinhaPrevisao({ previsao, onCancelar, cancelando }: {
  previsao: PrevisaoDeEstoque;
  onCancelar: (id: string) => void;
  cancelando: boolean;
}) {
  const atrasada = STATUS_QUE_PERMITEM_CANCELAR.includes(previsao.status)
    && new Date(previsao.expected_date).getTime() < Date.now();
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-border/60 p-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground">
          +{previsao.expected_quantity.toLocaleString("pt-BR")} un · {formateData(previsao.expected_date)}
          {atrasada && (
            <Badge variant="destructive" className="ml-2 gap-1">
              <AlertTriangle className="h-3 w-3" /> atrasada
            </Badge>
          )}
        </p>
        <p className="truncate text-xs text-muted-foreground">
          {ROTULO_DA_ORIGEM[previsao.source]}
          {previsao.color_name ? ` · ${previsao.color_name}` : ""}
          {previsao.supplier_name ? ` · ${previsao.supplier_name}` : ""}
          {previsao.source_reference ? ` · ${previsao.source_reference}` : ""}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Badge variant="outline">{ROTULO_DO_STATUS[previsao.status]}</Badge>
        {STATUS_QUE_PERMITEM_CANCELAR.includes(previsao.status) && (
          <Button
            size="icon"
            variant="ghost"
            aria-label="Cancelar previsão"
            disabled={cancelando}
            onClick={() => onCancelar(previsao.id)}
          >
            {cancelando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
          </Button>
        )}
      </div>
    </div>
  );
}

function FormularioPrevisao({ productId, productName, productSku, onRegistrado }: Props & { onRegistrado: () => void }) {
  const [quantidade, setQuantidade] = useState("");
  const [data, setData] = useState("");
  const [origem, setOrigem] = useState<OrigemDaPrevisao>("purchase_order");
  const [referencia, setReferencia] = useState("");
  const [fornecedor, setFornecedor] = useState("");
  const [observacao, setObservacao] = useState("");

  const quantidadeNumerica = Number(quantidade);
  const podeSalvar = Number.isInteger(quantidadeNumerica) && quantidadeNumerica > 0 && Boolean(data);

  const registrar = useMutation({
    mutationFn: () => futureStockService.registrar({
      product_id: productId,
      product_name: productName,
      product_sku: productSku,
      expected_quantity: quantidadeNumerica,
      expected_date: data,
      source: origem,
      source_reference: referencia.trim() || null,
      supplier_name: fornecedor.trim() || null,
      notes: observacao.trim() || null,
    }),
    onSuccess: () => {
      toast({ title: "Previsão registrada", description: `${quantidadeNumerica} un para ${formateData(data)}.` });
      setQuantidade("");
      setData("");
      setReferencia("");
      setFornecedor("");
      setObservacao("");
      onRegistrado();
    },
    onError: (erro: Error) => toast({ variant: "destructive", title: "Não foi possível registrar", description: erro.message }),
  });

  return (
    <div className="space-y-3 rounded-xl border border-dashed border-border p-4">
      <p className="text-sm font-medium text-foreground">Registrar previsão interna</p>
      <p className="text-xs text-muted-foreground">
        Para o que a Promo sabe e o fornecedor não publica no catálogo.
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor="previsao-quantidade">Quantidade</Label>
          <Input id="previsao-quantidade" type="number" min={1} step={1} value={quantidade}
            onChange={(e) => setQuantidade(e.target.value)} placeholder="500" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="previsao-data">Chega em</Label>
          <Input id="previsao-data" type="date" value={data} onChange={(e) => setData(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label>Origem</Label>
          <Select value={origem} onValueChange={(v) => setOrigem(v as OrigemDaPrevisao)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {ORIGENS.map((o) => <SelectItem key={o} value={o}>{ROTULO_DA_ORIGEM[o]}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="previsao-referencia">Referência</Label>
          <Input id="previsao-referencia" value={referencia} onChange={(e) => setReferencia(e.target.value)}
            placeholder="Pedido, NF ou OP" />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="previsao-fornecedor">Fornecedor</Label>
          <Input id="previsao-fornecedor" value={fornecedor} onChange={(e) => setFornecedor(e.target.value)} />
        </div>
      </div>
      <div className="space-y-1">
        <Label htmlFor="previsao-observacao">Observação</Label>
        <Textarea id="previsao-observacao" rows={2} value={observacao} onChange={(e) => setObservacao(e.target.value)} />
      </div>
      <Button size="sm" disabled={!podeSalvar || registrar.isPending} onClick={() => registrar.mutate()}>
        {registrar.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
        Registrar
      </Button>
    </div>
  );
}

export function FutureStockInterno({ productId, productName, productSku }: Props) {
  const queryClient = useQueryClient();
  const chave = ["future-stock-interno", productId];

  const consulta = useQuery({
    queryKey: chave,
    queryFn: () => futureStockService.listarDoProduto(productId),
  });

  const previsoes = useMemo(() => consulta.data ?? [], [consulta.data]);
  const resumo = useMemo(() => resumirPrevisoes(previsoes), [previsoes]);

  const cancelar = useMutation({
    mutationFn: (id: string) => futureStockService.alterarStatus(id, "cancelled"),
    onSuccess: () => {
      toast({ title: "Previsão cancelada" });
      queryClient.invalidateQueries({ queryKey: chave });
    },
    onError: (erro: Error) => toast({ variant: "destructive", title: "Não foi possível cancelar", description: erro.message }),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Truck className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium text-foreground">Previsões internas</span>
        </div>
        {resumo.quantidade > 0 && (
          <span className="text-xs text-muted-foreground">
            +{resumo.quantidade.toLocaleString("pt-BR")} un
            {resumo.proximaData ? ` · próxima em ${formateData(resumo.proximaData)}` : ""}
            {resumo.quantidadeAtrasada > 0 ? ` · ${resumo.quantidadeAtrasada.toLocaleString("pt-BR")} atrasada(s)` : ""}
          </span>
        )}
      </div>

      {consulta.isLoading && <div className="flex justify-center py-4"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>}
      {consulta.error && (
        <p className="text-sm text-destructive">Não foi possível carregar as previsões internas.</p>
      )}
      {!consulta.isLoading && !consulta.error && previsoes.length === 0 && (
        <p className="text-sm text-muted-foreground">Nenhuma previsão interna registrada para este produto.</p>
      )}
      {previsoes.map((previsao) => (
        <LinhaPrevisao
          key={previsao.id}
          previsao={previsao}
          cancelando={cancelar.isPending && cancelar.variables === previsao.id}
          onCancelar={(id) => cancelar.mutate(id)}
        />
      ))}

      <FormularioPrevisao
        productId={productId}
        productName={productName}
        productSku={productSku}
        onRegistrado={() => queryClient.invalidateQueries({ queryKey: chave })}
      />
    </div>
  );
}
