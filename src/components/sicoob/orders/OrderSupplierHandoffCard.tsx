import { useState, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Factory, Hash, RefreshCw, Send, ShieldCheck } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useDecidirHandoffFornecedor, useEnviarHandoffFornecedor, useSupplierHandoff } from '@/hooks/sicoob/useSupplierHandoff';
import {
  MOTIVOS_DIVERGENCIA_HANDOFF,
  assinaturaPacote,
  descreverDivergencia,
  podeDecidirHandoff,
  podeEnviarHandoff,
  rotuloStatusHandoff,
  varianteStatusHandoff,
  type HandoffFornecedor,
  type MotivoDivergencia,
  type StatusHandoff,
} from '@/lib/sicoob/supplierHandoff';

interface OrderSupplierHandoffCardProps {
  orderId: string;
  orderStatus: string;
  canManage: boolean;
}

function LinhaFato({ icone, rotulo, valor }: { icone: ReactNode; rotulo: string; valor: string }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="flex items-center gap-2 text-muted-foreground">{icone}{rotulo}</span>
      <span className="text-right font-medium">{valor}</span>
    </div>
  );
}

function SinaisDoPacote({ status, divergencias }: { status: StatusHandoff | string; divergencias: string[] | null }) {
  if (status === 'divergent') {
    return (
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertTitle>Divergencia apontada pelo fornecedor</AlertTitle>
        <AlertDescription>
          {(divergencias ?? []).join(' - ') || 'Regularize o pacote e envie novamente antes de produzir.'}
        </AlertDescription>
      </Alert>
    );
  }
  if (status === 'accepted') return null;
  return (
    <p className="text-xs text-muted-foreground">
      A entrada em producao fica bloqueada ate o fornecedor aceitar este pacote.
    </p>
  );
}

function PacoteResumo({ pacote, isLoading, handoffError }: { pacote: HandoffFornecedor | null; isLoading: boolean; handoffError: string | null }) {
  if (isLoading) return <p className="text-sm text-muted-foreground">Verificando pacote...</p>;
  if (handoffError) {
    return (
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertTitle>Pacote indisponivel</AlertTitle>
        <AlertDescription>{handoffError}</AlertDescription>
      </Alert>
    );
  }
  if (!pacote) {
    return (
      <p className="text-sm text-muted-foreground">
        Nenhum pacote enviado. A producao e liberada sem pacote enquanto nenhum envio for feito.
      </p>
    );
  }
  return (
    <>
      <div className="space-y-2 rounded-md border bg-muted/20 p-3">
        <LinhaFato icone={<Hash className="h-3.5 w-3.5" />} rotulo="Pacote" valor={`#${pacote.sequence} - ${assinaturaPacote(pacote.content_sha256)}`} />
        <LinhaFato icone={<ShieldCheck className="h-3.5 w-3.5" />} rotulo="Versao comercial / arte" valor={`v${pacote.quote_version ?? '-'} / v${pacote.artwork_version ?? '-'}`} />
        <LinhaFato icone={<Clock className="h-3.5 w-3.5" />} rotulo="Enviado em" valor={new Date(pacote.sent_at).toLocaleString('pt-BR')} />
        {pacote.decided_at && (
          <LinhaFato icone={<CheckCircle2 className="h-3.5 w-3.5" />} rotulo="Respondido em" valor={new Date(pacote.decided_at).toLocaleString('pt-BR')} />
        )}
        {pacote.decision_note && <p className="border-l-2 pl-2 text-xs text-muted-foreground">{pacote.decision_note}</p>}
      </div>
      <SinaisDoPacote status={pacote.status} divergencias={pacote.divergences} />
    </>
  );
}

function AcoesHandoff({ temPacote, podeEnviar, podeDecidir, aoEnviar, aoAceitar, aoDivergir }: {
  temPacote: boolean;
  podeEnviar: boolean;
  podeDecidir: boolean;
  aoEnviar: () => void;
  aoAceitar: () => void;
  aoDivergir: () => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {podeEnviar && (
        <Button size="sm" variant={temPacote ? 'outline' : 'default'} onClick={aoEnviar}>
          <Send className="mr-2 h-4 w-4" />
          {temPacote ? 'Reenviar pacote' : 'Enviar ao fornecedor'}
        </Button>
      )}
      {podeDecidir && (
        <>
          <Button size="sm" onClick={aoAceitar}><CheckCircle2 className="mr-2 h-4 w-4" /> Registrar aceite</Button>
          <Button size="sm" variant="outline" onClick={aoDivergir}><AlertTriangle className="mr-2 h-4 w-4" /> Registrar divergencia</Button>
        </>
      )}
      {!podeEnviar && !temPacote && (
        <p className="text-xs text-muted-foreground">
          O pedido so pode ser enviado ao fornecedor antes do inicio da producao.
        </p>
      )}
    </div>
  );
}

function EnvioDialog({ aberto, aoMudar, nota, aoMudarNota, enviando, confirmar }: {
  aberto: boolean;
  aoMudar: (aberto: boolean) => void;
  nota: string;
  aoMudarNota: (valor: string) => void;
  enviando: boolean;
  confirmar: () => void;
}) {
  return (
    <Dialog open={aberto} onOpenChange={aoMudar}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Enviar pacote ao fornecedor</DialogTitle>
          <DialogDescription>
            Congela a versao comercial aprovada, a arte aprovada vigente e a especificacao dos itens.
            Um envio novo substitui o pacote anterior.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="pb41-nota-envio">Observacao ao fornecedor (opcional)</Label>
          <Textarea
            id="pb41-nota-envio"
            value={nota}
            onChange={(event) => aoMudarNota(event.target.value)}
            rows={3}
            placeholder="Prazo, embalagem, ponto de atencao"
          />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => aoMudar(false)}>Cancelar</Button>
          <Button onClick={confirmar} disabled={enviando}>
            {enviando && <RefreshCw className="mr-2 h-4 w-4 animate-spin" />}
            Enviar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MotivosChecklist({ motivos, aoAlternarMotivo }: { motivos: MotivoDivergencia[]; aoAlternarMotivo: (valor: MotivoDivergencia) => void }) {
  return (
    <div className="space-y-2">
      <Label>O que divergiu</Label>
      <div className="space-y-1">
        {MOTIVOS_DIVERGENCIA_HANDOFF.map((motivo) => (
          <label key={motivo.valor} className="flex cursor-pointer items-center gap-2 text-sm" htmlFor={`pb41-motivo-${motivo.valor}`}>
            <Checkbox
              id={`pb41-motivo-${motivo.valor}`}
              checked={motivos.includes(motivo.valor)}
              onCheckedChange={() => aoAlternarMotivo(motivo.valor)}
            />
            {motivo.rotulo}
          </label>
        ))}
      </div>
    </div>
  );
}

function DecisaoDialog({ decisao, aoFechar, motivos, aoAlternarMotivo, observacao, aoMudarObservacao, notaValida, salvando, confirmar }: {
  decisao: 'accepted' | 'divergent' | null;
  aoFechar: () => void;
  motivos: MotivoDivergencia[];
  aoAlternarMotivo: (valor: MotivoDivergencia) => void;
  observacao: string;
  aoMudarObservacao: (valor: string) => void;
  notaValida: boolean;
  salvando: boolean;
  confirmar: () => void;
}) {
  const ehDivergencia = decisao === 'divergent';
  return (
    <Dialog open={decisao !== null} onOpenChange={(aberto) => !aberto && aoFechar()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{ehDivergencia ? 'Registrar divergencia' : 'Registrar aceite do fornecedor'}</DialogTitle>
          <DialogDescription>
            A resposta fica gravada no pacote e nao pode ser alterada; correcoes exigem um novo envio.
          </DialogDescription>
        </DialogHeader>
        {ehDivergencia && <MotivosChecklist motivos={motivos} aoAlternarMotivo={aoAlternarMotivo} />}
        <div className="space-y-2">
          <Label htmlFor="pb41-obs">Resposta do fornecedor (minimo 10 caracteres)</Label>
          <Textarea
            id="pb41-obs"
            value={observacao}
            onChange={(event) => aoMudarObservacao(event.target.value)}
            rows={3}
            placeholder="Quem respondeu e o que foi combinado."
          />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={aoFechar}>Cancelar</Button>
          <Button onClick={confirmar} disabled={salvando || !notaValida}>
            {salvando && <RefreshCw className="mr-2 h-4 w-4 animate-spin" />}
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function useHandoffController(orderId: string, orderStatus: string, canManage: boolean) {
  const handoff = useSupplierHandoff(orderId);
  const enviar = useEnviarHandoffFornecedor();
  const decidir = useDecidirHandoffFornecedor();
  const [envioAberto, setEnvioAberto] = useState(false);
  const [notaEnvio, setNotaEnvio] = useState('');
  const [decisao, setDecisao] = useState<'accepted' | 'divergent' | null>(null);
  const [motivos, setMotivos] = useState<MotivoDivergencia[]>([]);
  const [observacao, setObservacao] = useState('');

  const pacote = handoff.data ?? null;
  const podeEnviar = canManage && podeEnviarHandoff(orderStatus);
  const podeDecidir = canManage && Boolean(pacote) && podeDecidirHandoff(pacote?.status ?? '');
  const notaDecisao = descreverDivergencia(decisao === 'divergent' ? motivos : [], observacao);

  const abrirDecisao = (tipo: 'accepted' | 'divergent') => {
    setDecisao(tipo);
    setMotivos([]);
    setObservacao('');
  };

  const alternarMotivo = (valor: MotivoDivergencia) => {
    setMotivos((atual) => (atual.includes(valor) ? atual.filter((item) => item !== valor) : [...atual, valor]));
  };

  const limparDecisao = () => {
    setDecisao(null);
    setMotivos([]);
    setObservacao('');
  };

  const confirmarEnvio = () => {
    enviar.mutate({ orderId, nota: notaEnvio }, {
      onSuccess: () => {
        setEnvioAberto(false);
        setNotaEnvio('');
      },
    });
  };

  const confirmarDecisao = () => {
    if (!decisao || !pacote) return;
    decidir.mutate({ handoffId: pacote.handoff_id, decisao, nota: notaDecisao }, { onSuccess: limparDecisao });
  };

  const estado = {
    enviar, decidir, envioAberto, setEnvioAberto, notaEnvio, setNotaEnvio, decisao, setDecisao,
    motivos, observacao, setObservacao, abrirDecisao, alternarMotivo, confirmarEnvio, confirmarDecisao,
  };

  return { handoff, pacote, podeEnviar, podeDecidir, notaDecisao, estado };
}

export function OrderSupplierHandoffCard({ orderId, orderStatus, canManage }: OrderSupplierHandoffCardProps) {
  const { handoff, pacote, podeEnviar, podeDecidir, notaDecisao, estado } = useHandoffController(orderId, orderStatus, canManage);
  const { enviar, decidir, envioAberto, setEnvioAberto, notaEnvio, setNotaEnvio, decisao, setDecisao, motivos, observacao, setObservacao, abrirDecisao, alternarMotivo, confirmarEnvio, confirmarDecisao } = estado;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between text-sm font-bold uppercase tracking-wider text-muted-foreground">
          <span className="flex items-center gap-2"><Factory className="h-4 w-4" /> Passagem ao fornecedor</span>
          {pacote && <Badge variant={varianteStatusHandoff(pacote.status)}>{rotuloStatusHandoff(pacote.status)}</Badge>}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <PacoteResumo
          pacote={pacote}
          isLoading={handoff.isLoading}
          handoffError={handoff.error ? (handoff.error as Error).message : null}
        />
        {canManage && (
          <AcoesHandoff
            temPacote={Boolean(pacote)}
            podeEnviar={podeEnviar}
            podeDecidir={podeDecidir}
            aoEnviar={() => setEnvioAberto(true)}
            aoAceitar={() => abrirDecisao('accepted')}
            aoDivergir={() => abrirDecisao('divergent')}
          />
        )}
        <EnvioDialog
          aberto={envioAberto}
          aoMudar={setEnvioAberto}
          nota={notaEnvio}
          aoMudarNota={setNotaEnvio}
          enviando={enviar.isPending}
          confirmar={confirmarEnvio}
        />
        <DecisaoDialog
          decisao={decisao}
          aoFechar={() => setDecisao(null)}
          motivos={motivos}
          aoAlternarMotivo={alternarMotivo}
          observacao={observacao}
          aoMudarObservacao={setObservacao}
          notaValida={notaDecisao.trim().length >= 10}
          salvando={decidir.isPending}
          confirmar={confirmarDecisao}
        />
      </CardContent>
    </Card>
  );
}