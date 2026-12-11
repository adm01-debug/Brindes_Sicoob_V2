import { type FormEvent, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { OrderService } from "@/services/OrderService";
import type { OrderComment } from "@/types/orders";
import { useSicoobOrderComments } from "@/hooks/sicoob/useSicoobOrderComments";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { MessageSquare, Send, ShieldAlert, Clock, User } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

function iniciais(nome: string): string {
  return nome
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0]?.toUpperCase() ?? "")
    .join("");
}

type GestorMencionavel = Awaited<ReturnType<typeof OrderService.listMentionableManagers>>[number];

/** Termo digitado depois do ultimo "@" (vazio quando nao ha mencao em curso). */
function termoAposArroba(texto: string): string {
  const indice = texto.lastIndexOf("@");
  if (indice < 0) return "";
  return texto.slice(indice + 1).trim().toLowerCase();
}

function filtrarGestores(gestores: GestorMencionavel[], termo: string): GestorMencionavel[] {
  return gestores
    .filter((gestor) => gestor.full_name.toLowerCase().includes(termo))
    .slice(0, 8);
}

function substituirTermoDeMencao(texto: string, nome: string): string {
  const indiceArroba = texto.lastIndexOf("@");
  const antes = indiceArroba >= 0 ? texto.slice(0, indiceArroba) : `${texto} `;
  return `${antes}@${nome} `;
}

function MencaoMenu({ gestores, onEscolher }: { gestores: GestorMencionavel[]; onEscolher: (nome: string) => void }) {
  return (
    <div className="absolute bottom-full left-0 z-50 mb-1 max-h-56 w-64 overflow-y-auto rounded-md border bg-white p-1 shadow-lg" aria-label="Sugest\u00f5es de men\u00e7\u00e3o">
      <p className="text-[9px] font-bold text-muted-foreground px-2 py-1 uppercase">Mencionar Gestor</p>
              {gestores.length === 0 ? (
                <p className="px-2 py-2 text-xs text-muted-foreground">Nenhum gestor disponível.</p>
              ) : gestores.map((gestor) => (
                <Button
                  key={gestor.user_id}
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start h-8 text-xs gap-2"
                  onClick={() => onEscolher(gestor.full_name)}
                >
                  <Avatar className="h-5 w-5">
                    <AvatarFallback className="text-[8px]">{iniciais(gestor.full_name)}</AvatarFallback>
                  </Avatar>
                  <span className="truncate">{gestor.full_name}</span>
                  <span className="ml-auto text-[9px] text-muted-foreground">{gestor.role}</span>
                </Button>
              ))}
    </div>
  );
}

interface OrderCommentsTabProps {
  orderId: string;
}

function ListaComentarios({
  comments,
  isLoading,
}: {
  comments: OrderComment[] | undefined;
  isLoading: boolean;
}) {
  if (isLoading) {
    return (
      <div role="status" aria-live="polite" className="text-center py-8 text-muted-foreground animate-pulse">
        Carregando mensagens...
      </div>
    );
  }

  if (!comments || comments.length === 0) {
    return (
      <div className="text-center py-12 border-2 border-dashed rounded-xl bg-muted/10">
        <MessageSquare className="h-8 w-8 text-muted-foreground/30 mx-auto mb-2" />
        <p className="text-sm text-muted-foreground">Nenhum comentário registrado ainda.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {comments.map((comment) => (
        <ComentarioItem key={comment.id} comment={comment} />
      ))}
    </div>
  );
}

function ComentarioItem({ comment }: { comment: OrderComment }) {
  const autor = comment.author;
  const nomeAutor = autor?.full_name || "Usuário Sicoob";
  return (
    <div
      className={cn(
        "group flex flex-col gap-2 p-4 rounded-xl border transition-all hover:shadow-sm",
        comment.is_internal ? "bg-warning/5 border-warning/30" : "bg-white border-muted/60",
      )}
    >
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <Avatar className="h-8 w-8 border">
            <AvatarImage src={autor?.avatar_url ?? ""} />
            <AvatarFallback className="bg-muted text-[10px]">
              {iniciais(nomeAutor)}
            </AvatarFallback>
          </Avatar>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-foreground">{nomeAutor}</span>
              {comment.is_internal ? (
                <Badge variant="outline" className="h-5 bg-warning/10 text-warning-foreground dark:text-warning border-warning/20 text-[10px] gap-1 px-1.5 py-0">
                  <ShieldAlert className="h-3 w-3" />
                  INTERNO
                </Badge>
              ) : null}
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
              <Clock className="h-3 w-3" />
              {format(new Date(comment.created_at), "dd MMM, HH:mm", { locale: ptBR })}
            </div>
          </div>
        </div>
      </div>

      <div className="pl-11 pr-2">
        <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">
          {comment.content}
        </p>
      </div>
    </div>
  );
}

export const OrderCommentsTab = ({ orderId }: OrderCommentsTabProps) => {
  const { isSupervisorOrAbove } = useAuth();
  const [newComment, setNewComment] = useState("");
  const [isInternal, setIsInternal] = useState(false);
  const { comments, addComment, isLoading } = useSicoobOrderComments(orderId);

  const mostrarControleInterno = isSupervisorOrAbove === true;

  // SIC-115: mencoes reais. Antes a lista era so "@Admin Central" fixo e
  // ninguem era avisado. Agora vem de user_roles + profiles.
  const { data: gestores = [] } = useQuery({
    queryKey: ["order-mentionable-managers"],
    queryFn: () => OrderService.listMentionableManagers(),
    staleTime: 5 * 60 * 1000,
  });
  const gestoresFiltrados = filtrarGestores(gestores, termoAposArroba(newComment));


  const inserirMencao = (nome: string) => {
    setNewComment(substituirTermoDeMencao(newComment, nome));
  };

  const podeEnviar = Boolean(newComment.trim()) && !addComment.isPending;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!podeEnviar) return;

    addComment.mutate({
      content: newComment,
      isInternal: isInternal
    }, {
      onSuccess: () => {
        setNewComment("");
        setIsInternal(false);
      }
    });
  };

  return (
    <div className="space-y-6">
      <Card className="border-[1.5px]">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-bold flex items-center gap-2">
            <MessageSquare className="h-4 w-4" />
            Comunicação do Pedido
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4" aria-busy={addComment.isPending}>
            <div className="relative">
              <Label htmlFor="order-comment" className="sr-only">Comentário do pedido</Label>
              <Textarea
                id="order-comment"
                placeholder="Escreva uma mensagem... Use @ para mencionar gestores."
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                className="min-h-[100px] resize-none border-muted-foreground/20 focus-visible:ring-sicoob-green pr-12"
                aria-describedby="order-comment-hint"
              />
              <p id="order-comment-hint" className="sr-only">Digite arroba para mencionar um gestor.</p>
              {newComment.includes("@") ? (
                <MencaoMenu gestores={gestoresFiltrados} onEscolher={inserirMencao} />
              ) : null}
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              {mostrarControleInterno ? (
                <div className="flex items-center space-x-2">
                  <Switch 
                    id="internal-mode" 
                    checked={isInternal} 
                    onCheckedChange={setIsInternal}
                    className="data-[state=checked]:bg-warning"
                  />
                  <Label htmlFor="internal-mode" className="text-xs cursor-pointer flex items-center gap-1.5 text-muted-foreground">
                    {isInternal ? (
                      <>
                        <ShieldAlert className="h-3 w-3 text-warning-foreground dark:text-warning" />
                        <span className="text-warning-foreground font-medium dark:text-warning">Nota Interna (Apenas Gestão)</span>
                      </>
                    ) : (
                      <>
                        <User className="h-3 w-3" />
                        <span>Comentário Público</span>
                      </>
                    )}
                  </Label>
                </div>
              ) : <div />}
              
              <Button 
                type="submit" 
                size="sm" 
                className="bg-sicoob-green hover:bg-sicoob-green-dark text-white gap-2"
                disabled={!podeEnviar}
              >
                {addComment.isPending ? "Enviando..." : (
                  <>
                    <Send className="h-4 w-4" />
                    Enviar
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <ListaComentarios comments={comments} isLoading={isLoading} />
    </div>
  );
};
