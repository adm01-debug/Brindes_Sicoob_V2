import { useState } from 'react';
import { AlertTriangle, GitPullRequestArrow, Loader2, ShieldAlert } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/contexts/AuthContext';
import { useDecidirRevisao, useOrderRevision, useSolicitarRevisao } from '@/hooks/sicoob/useOrderRevision';
import {
  ESCOPOS_REVISAO,
  descreverEfeito,
  escopoExigeDestino,
  escopoExigeQuantidade,
  formatarMoeda,
  motivoRevisaoValido,
  notaRecusaValida,
  pedidoAceitaRevisao,
  podeDecidirRevisao,
  quantidadeNovaValida,
  rotuloEscopo,
  variacaoTotal,
  type EscopoRevisao,
  type RevisaoPedido,
} from '@/lib/sicoob/orderRevision';

export interface ItemRevisavel {
  id: string;
  nome: string;
  quantidade: number;
  destinos: { id: string; nome: string; quantidade: number }[];
}

interface OrderRevisionCardProps {
  orderId: string;
  orderStatus: string;
  canManage: boolean;
  itens: ItemRevisavel[];
}

function ResumoRevisao({ revisao }: { revisao: RevisaoPedido }) {
  const variacao = variacaoTotal(revisao);
  return (
    <div className="space-y-2 rounded-md border bg-muted/20 p-3 text-sm">
      <div className="flex items-center justify-between">
        <span className="font-medium">{rotuloEscopo(revisao.escopo)}</span>
        <Badge variant={revisao.status === 'pending' ? 'secondary' : 'outline'}>
          {revisao.status === 'pending' ? 'Aguardando decisão' : 'Aprovada'}
        </Badge>
      </div>
      <p className="text-xs text-muted-foreground">{descreverEfeito(revisao)}</p>
      {variacao !== 0 && (
        <p className="text-xs">
          Total do pedido: {formatarMoeda(revisao.total_antes)} {'->'} {formatarMoeda(revisao.total_depois)}
          <span className={variacao < 0 ? 'ml-1 text-emerald-600' : 'ml-1 text-destructive'}>
            ({variacao > 0 ? '+' : ''}{formatarMoeda(variacao)})
          </span>
        </p>
      )}
      <p className="border-l-2 pl-2 text-xs text-muted-foreground">{revisao.motivo}</p>
      {revisao.nota_decisao && (
        <p className="text-xs text-muted-foreground">Decisão: {revisao.nota_decisao}</p>
      )}
    </div>
  );
}

function CamposEscopo({ escopo, itens, itemId, destinoId, quantidade, aoMudarItem, aoMudarDestino, aoMudarQuantidade }: {
  escopo: EscopoRevisao;
  itens: ItemRevisavel[];
  itemId: string;
  destinoId: string;
  quantidade: string;
  aoMudarItem: (valor: string) => void;
  aoMudarDestino: (valor: string) => void;
  aoMudarQuantidade: (valor: string) => void;
}) {
  const itemSelecionado = itens.find((item) => item.id === itemId);
  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="plb39-item">Item</Label>
        <Select value={itemId} onValueChange={aoMudarItem}>
          <SelectTrigger id="plb39-item"><SelectValue placeholder="Selecione o item" /></SelectTrigger>
          <SelectContent>
            {itens.map((item) => (
              <SelectItem key={item.id} value={item.id}>{item.nome} ({item.quantidade})</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {escopoExigeDestino(escopo) && (
        <div className="space-y-2">
          <Label htmlFor="plb39-destino">Destino</Label>
          <Select value={destinoId} onValueChange={aoMudarDestino}>
            <SelectTrigger id="plb39-destino"><SelectValue placeholder="Selecione o destino" /></SelectTrigger>
            <SelectContent>
              {(itemSelecionado?.destinos ?? []).map((destino) => (
                <SelectItem key={destino.id} value={destino.id}>{destino.nome} ({destino.quantidade})</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      {escopoExigeQuantidade(escopo) && (
        <div className="space-y-2">
          <Label htmlFor="plb39-qtd">Nova quantidade</Label>
          <Input id="plb39-qtd" type="number" min={0} value={quantidade} onChange={(event) => aoMudarQuantidade(event.target.value)} />
        </div>
      )}
    </>
  );
}

function SolicitarDialog({ aberto, aoMudar, orderId, itens, aoConcluir }: {
  aberto: boolean;
  aoMudar: (aberto: boolean) => void;
  orderId: string;
  itens: ItemRevisavel[];
  aoConcluir: () => void;
}) {
  const solicitar = useSolicitarRevisao();
  const [escopo, setEscopo] = useState<EscopoRevisao>('item_quantity');
  const [itemId, setItemId] = useState('');
  const [destinoId, setDestinoId] = useState('');
  const [quantidade, setQuantidade] = useState('');
  const [motivo, setMotivo] = useState('');

  const pronto = Boolean(itemId)
    && motivoRevisaoValido(motivo)
    && (!escopoExigeDestino(escopo) || Boolean(destinoId))
    && (!escopoExigeQuantidade(escopo) || quantidadeNovaValida(quantidade));

  const enviar = () => {
    solicitar.mutate({
      orderId,
      escopo,
      itemId,
      destinationId: escopoExigeDestino(escopo) ? destinoId : null,
      quantidadeDepois: escopoExigeQuantidade(escopo) ? Number(quantidade) : null,
      motivo,
    }, {
      onSuccess: () => {
        setItemId('');
        setDestinoId('');
        setQuantidade('');
        setMotivo('');
        aoConcluir();
      },
    });
  };

  return (
    <Dialog open={aberto} onOpenChange={aoMudar}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Solicitar revisão do pedido</DialogTitle>
          <DialogDescription>
            Nada muda até a aprovação. Quem solicita não decide, e a aprovação reabre a arte e o pacote
            enviado ao fornecedor.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="plb39-escopo">O que revisar</Label>
            <Select value={escopo} onValueChange={(valor) => setEscopo(valor as EscopoRevisao)}>
              <SelectTrigger id="plb39-escopo"><SelectValue /></SelectTrigger>
              <SelectContent>
                {ESCOPOS_REVISAO.map((opcao) => (
                  <SelectItem key={opcao.valor} value={opcao.valor}>{opcao.rotulo} — {opcao.descricao}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <CamposEscopo
            escopo={escopo}
            itens={itens}
            itemId={itemId}
            destinoId={destinoId}
            quantidade={quantidade}
            aoMudarItem={setItemId}
            aoMudarDestino={setDestinoId}
            aoMudarQuantidade={setQuantidade}
          />
          <div className="space-y-2">
            <Label htmlFor="plb39-motivo">Motivo (mínimo 20 caracteres)</Label>
            <Textarea id="plb39-motivo" rows={3} value={motivo} onChange={(event) => setMotivo(event.target.value)} placeholder="O que o cliente pediu e por quê." />
          </div>
          {solicitar.error && <p className="text-xs text-destructive">{(solicitar.error as Error).message}</p>}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => aoMudar(false)}>Cancelar</Button>
          <Button onClick={enviar} disabled={!pronto || solicitar.isPending}>
            {solicitar.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Solicitar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DecidirDialog({ revisao, aoFechar }: { revisao: RevisaoPedido | null; aoFechar: () => void }) {
  const decidir = useDecidirRevisao();
  const [nota, setNota] = useState('');
  const recusar = () => {
    if (!revisao) return;
    decidir.mutate({ changeId: revisao.change_id, orderId: '', aprovar: false, nota }, {
      onSuccess: () => { setNota(''); aoFechar(); },
    });
  };
  return (
    <Dialog open={Boolean(revisao)} onOpenChange={(aberto) => !aberto && aoFechar()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Decidir revisão</DialogTitle>
          <DialogDescription>
            Aprovar aplica o ajuste e reabre arte e pacote do fornecedor. Recusar mantém o pedido como está.
          </DialogDescription>
        </DialogHeader>
        {revisao && <ResumoRevisao revisao={revisao} />}
        <div className="space-y-2">
          <Label htmlFor="plb39-nota">Justificativa da recusa (obrigatória ao recusar)</Label>
          <Textarea id="plb39-nota" rows={2} value={nota} onChange={(event) => setNota(event.target.value)} />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={aoFechar}>Fechar</Button>
          <Button variant="outline" onClick={recusar} disabled={!notaRecusaValida(nota) || decidir.isPending}>Recusar</Button>
          <Button onClick={() => revisao && decidir.mutate({ changeId: revisao.change_id, orderId: '', aprovar: true })} disabled={decidir.isPending}>
            Aprovar e aplicar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SituacaoRevisao({ isLoading, erro, revisao }: { isLoading: boolean; erro: string | null; revisao: RevisaoPedido | null }) {
  if (erro) {
    return (
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertTitle>Revisão indisponível</AlertTitle>
        <AlertDescription>{erro}</AlertDescription>
      </Alert>
    );
  }
  if (isLoading) return <p className="text-sm text-muted-foreground">Carregando...</p>;
  if (!revisao) {
    return (
      <p className="text-sm text-muted-foreground">
        Nenhuma revisão em andamento. Ajustes depois da aprovação entram por aqui.
      </p>
    );
  }
  return <ResumoRevisao revisao={revisao} />;
}

function BotoesRevisao({ aceitaRevisao, podeDecidir, revisao, aoSolicitar, aoDecidir }: {
  aceitaRevisao: boolean;
  podeDecidir: boolean;
  revisao: RevisaoPedido | null;
  aoSolicitar: () => void;
  aoDecidir: () => void;
}) {
  const podeSolicitar = aceitaRevisao && revisao?.status !== 'pending';
  if (!podeSolicitar && !podeDecidir) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {podeSolicitar && (
        <Button size="sm" variant="outline" onClick={aoSolicitar}>
          <GitPullRequestArrow className="mr-2 h-4 w-4" /> Solicitar revisão
        </Button>
      )}
      {podeDecidir && <Button size="sm" onClick={aoDecidir}>Decidir revisão</Button>}
    </div>
  );
}

export function OrderRevisionCard({ orderId, orderStatus, canManage, itens }: OrderRevisionCardProps) {
  const { user } = useAuth();
  const { data: revisao, isLoading, error } = useOrderRevision(orderId);
  if (!canManage) return null;
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-muted-foreground">
          <GitPullRequestArrow className="h-4 w-4" /> Revisão do pedido
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <ConteudoRevisao orderId={orderId} orderStatus={orderStatus} itens={itens} revisao={revisao ?? null} isLoading={isLoading} erro={error ? (error as Error).message : null} userId={user?.id ?? null} />
      </CardContent>
    </Card>
  );
}

function ConteudoRevisao({ orderId, orderStatus, itens, revisao, isLoading, erro, userId }: {
  orderId: string;
  orderStatus: string;
  itens: ItemRevisavel[];
  revisao: RevisaoPedido | null;
  isLoading: boolean;
  erro: string | null;
  userId: string | null;
}) {
  const [solicitarAberto, setSolicitarAberto] = useState(false);
  const [decidindo, setDecidindo] = useState(false);
  const aceitaRevisao = pedidoAceitaRevisao(orderStatus);
  const podeDecidir = podeDecidirRevisao(revisao, userId);

  return (
    <>
        <SituacaoRevisao isLoading={isLoading} erro={erro} revisao={revisao} />
        {revisao?.status === 'pending' && !podeDecidir && (
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <ShieldAlert className="h-3.5 w-3.5" /> Você solicitou: a decisão é de outra pessoa.
          </p>
        )}
        <BotoesRevisao aceitaRevisao={aceitaRevisao} podeDecidir={podeDecidir} revisao={revisao} aoSolicitar={() => setSolicitarAberto(true)} aoDecidir={() => setDecidindo(true)} />
        <SolicitarDialog aberto={solicitarAberto} aoMudar={setSolicitarAberto} orderId={orderId} itens={itens} aoConcluir={() => setSolicitarAberto(false)} />
        <DecidirDialog revisao={decidindo ? revisao : null} aoFechar={() => setDecidindo(false)} />
    </>
  );
}
