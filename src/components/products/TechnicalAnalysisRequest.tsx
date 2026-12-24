// PLB-12: a ficha do produto está incompleta. Em vez de deixar o cooperado
// comprar no escuro, a tela mostra o que falta e abre a análise técnica com
// protocolo, reaproveitando o canal de chamados da PLB-49.

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { ClipboardCheck, Loader2, Send } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { avaliarFichaDoProduto, rotularPecas, type AvaliacaoFicha } from "@/lib/sicoob/productTechnicalAnalysis";
import { requestProductTechnicalAnalysis } from "@/services/supportTicketsService";
import type { Product } from "@/types/product-catalog";

function useAnaliseTecnica(product: Product, avaliacao: AvaliacaoFicha) {
  const { toast } = useToast();
  const [observacao, setObservacao] = useState("");
  const [protocolo, setProtocolo] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      requestProductTechnicalAnalysis({
        productId: product.id,
        productName: product.name,
        pecasFaltantes: avaliacao.faltantes,
        observacao,
      }),
    onSuccess: ticket => {
      const numero = ticket.protocol ?? ticket.id;
      setProtocolo(numero);
      setObservacao("");
      toast({
        title: "Análise técnica solicitada",
        description: `Protocolo ${numero}. Você acompanha a resposta pela Central de Ajuda.`,
      });
    },
    onError: error =>
      toast({
        title: "Não foi possível solicitar a análise",
        description: error instanceof Error ? error.message : undefined,
        variant: "destructive",
      }),
  });

  return { observacao, setObservacao, protocolo, enviar: () => mutation.mutate(), enviando: mutation.isPending };
}

function ProtocoloRegistrado({ protocolo }: { protocolo: string }) {
  return (
    <p className="mt-3 rounded-lg bg-white/70 p-3 text-sm">
      Pedido registrado sob o protocolo <span className="font-semibold tabular-nums">{protocolo}</span>.
      Acompanhe a resposta na Central de Ajuda.
    </p>
  );
}

function FormularioAnalise({
  observacao,
  onObservacao,
  enviar,
  enviando,
}: {
  observacao: string;
  onObservacao: (valor: string) => void;
  enviar: () => void;
  enviando: boolean;
}) {
  return (
    <form
      className="mt-3 space-y-2"
      onSubmit={event => {
        event.preventDefault();
        enviar();
      }}
    >
      <Label htmlFor="analise-tecnica-observacao" className="text-xs">
        O que você precisa saber? (opcional)
      </Label>
      <Textarea
        id="analise-tecnica-observacao"
        rows={2}
        value={observacao}
        onChange={event => onObservacao(event.target.value)}
        placeholder="Ex.: preciso da altura para caber na prateleira da agência"
      />
      <Button type="submit" size="sm" className="rounded-full bg-[#003641] text-white hover:bg-[#002B34]" disabled={enviando}>
        {enviando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="mr-2 h-4 w-4" aria-hidden="true" />}
        Solicitar análise técnica
      </Button>
    </form>
  );
}

interface Props {
  product: Product;
}

export function TechnicalAnalysisRequest({ product }: Props) {
  const avaliacao = avaliarFichaDoProduto(product);
  const { observacao, setObservacao, protocolo, enviar, enviando } = useAnaliseTecnica(product, avaliacao);

  if (avaliacao.completa) return null;

  return (
    <div className="rounded-2xl border border-dashed border-[#007A70]/40 bg-[#E3F5F2]/40 p-5 xl:p-6">
      <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-foreground xl:text-sm">
        <ClipboardCheck className="h-4 w-4 text-[#007A70]" aria-hidden="true" />
        Ficha incompleta
      </h4>
      <p className="mt-2 text-sm text-muted-foreground">
        Este produto ainda não informa {rotularPecas(avaliacao.faltantes)}. Pedimos a avaliação
        técnica e o protocolo fica ligado ao produto, sem precisar abrir chamado por fora.
      </p>
      {protocolo ? (
        <ProtocoloRegistrado protocolo={protocolo} />
      ) : (
        <FormularioAnalise observacao={observacao} onObservacao={setObservacao} enviar={enviar} enviando={enviando} />
      )}
    </div>
  );
}
