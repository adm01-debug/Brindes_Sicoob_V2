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
import { avaliarFichaDoProduto, rotularPecas } from "@/lib/sicoob/productTechnicalAnalysis";
import { requestProductTechnicalAnalysis } from "@/services/supportTicketsService";
import type { Product } from "@/types/product-catalog";

interface Props {
  product: Product;
}

export function TechnicalAnalysisRequest({ product }: Props) {
  const { toast } = useToast();
  const [observacao, setObservacao] = useState("");
  const [protocolo, setProtocolo] = useState<string | null>(null);
  const avaliacao = avaliarFichaDoProduto(product);

  const mutation = useMutation({
    mutationFn: () =>
      requestProductTechnicalAnalysis({
        productId: product.id,
        productName: product.name,
        pecasFaltantes: avaliacao.faltantes,
        observacao,
      }),
    onSuccess: ticket => {
      setProtocolo(ticket.protocol ?? ticket.id);
      setObservacao("");
      toast({
        title: "Análise técnica solicitada",
        description: `Protocolo ${ticket.protocol ?? ticket.id}. Você acompanha a resposta pela Central de Ajuda.`,
      });
    },
    onError: error =>
      toast({
        title: "Não foi possível solicitar a análise",
        description: error instanceof Error ? error.message : undefined,
        variant: "destructive",
      }),
  });

  if (avaliacao.completa) return null;

  const faltantes = rotularPecas(avaliacao.faltantes);

  return (
    <div className="rounded-2xl border border-dashed border-[#007A70]/40 bg-[#E3F5F2]/40 p-5 xl:p-6">
      <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-foreground xl:text-sm">
        <ClipboardCheck className="h-4 w-4 text-[#007A70]" aria-hidden="true" />
        Ficha incompleta
      </h4>
      <p className="mt-2 text-sm text-muted-foreground">
        Este produto ainda não informa {faltantes}. Pedimos a avaliação técnica e o
        protocolo fica ligado ao produto, sem precisar abrir chamado por fora.
      </p>

      {protocolo ? (
        <p className="mt-3 rounded-lg bg-white/70 p-3 text-sm">
          Pedido registrado sob o protocolo{" "}
          <span className="font-semibold tabular-nums">{protocolo}</span>. Acompanhe a resposta
          na Central de Ajuda.
        </p>
      ) : (
        <div className="mt-3 space-y-2">
          <Label htmlFor="analise-tecnica-observacao" className="text-xs">
            O que você precisa saber? (opcional)
          </Label>
          <Textarea
            id="analise-tecnica-observacao"
            rows={2}
            value={observacao}
            onChange={event => setObservacao(event.target.value)}
            placeholder="Ex.: preciso da altura para caber na prateleira da agência"
          />
          <Button
            type="button"
            size="sm"
            className="rounded-full bg-[#003641] text-white hover:bg-[#002B34]"
            disabled={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="mr-2 h-4 w-4" aria-hidden="true" />
            )}
            Solicitar análise técnica
          </Button>
        </div>
      )}
    </div>
  );
}
