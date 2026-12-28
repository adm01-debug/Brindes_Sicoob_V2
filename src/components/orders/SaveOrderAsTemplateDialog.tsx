import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BookmarkPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { OrderService } from "@/services/OrderService";

interface Props {
  orderId: string;
  /** Sugestão de nome; o vendedor pode trocar. */
  nomeSugerido?: string | null;
  disabled?: boolean;
}

/**
 * DB-13: salva o pedido atual como modelo reutilizável.
 *
 * O modelo fica em `order_templates`/`order_template_items` e reaparece em
 * `OrderTemplatesSheet`, na tela de orçamentos, para começar um pedido novo
 * com os mesmos produtos.
 */
export function SaveOrderAsTemplateDialog({ orderId, nomeSugerido, disabled }: Props) {
  const [aberto, setAberto] = useState(false);
  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const qc = useQueryClient();

  const salvar = useMutation({
    mutationFn: () => OrderService.createTemplateFromOrder(orderId, nome, descricao),
    onSuccess: () => {
      // A lista de modelos é a mesma usada em OrderTemplatesSheet.
      void qc.invalidateQueries({ queryKey: ["order-templates"] });
      toast.success(`Modelo "${nome.trim()}" salvo.`);
      setAberto(false);
      setNome("");
      setDescricao("");
    },
    onError: (erro: Error) => toast.error(erro.message),
  });

  return (
    <Dialog
      open={aberto}
      onOpenChange={(valor) => {
        setAberto(valor);
        if (valor) setNome((atual) => atual || (nomeSugerido ?? "").slice(0, 200));
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2" disabled={disabled}>
          <BookmarkPlus className="h-4 w-4" /> Salvar como modelo
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Salvar pedido como modelo</DialogTitle>
          <DialogDescription>
            O modelo guarda os produtos e preços deste pedido para você montar pedidos parecidos depois.
            A quantidade não é copiada: cada item entra com 1 unidade.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="modelo-nome">Nome do modelo</Label>
            <Input
              id="modelo-nome"
              value={nome}
              maxLength={200}
              placeholder="Ex.: Kit boas-vindas — cliente X"
              onChange={(e) => setNome(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="modelo-descricao">Descrição (opcional)</Label>
            <Textarea
              id="modelo-descricao"
              value={descricao}
              rows={3}
              onChange={(e) => setDescricao(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAberto(false)}>Cancelar</Button>
          <Button
            onClick={() => salvar.mutate()}
            disabled={salvar.isPending || nome.trim().length === 0}
          >
            {salvar.isPending ? "Salvando..." : "Salvar modelo"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
