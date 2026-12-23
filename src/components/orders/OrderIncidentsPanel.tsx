import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AlertTriangle, ChevronDown, ChevronRight, Loader2, Plus } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import {
  INCIDENT_CATEGORIES,
  INCIDENT_SOLUTIONS,
  abrirOcorrencia,
  listarEventosDaOcorrencia,
  listarOcorrenciasDoPedido,
  transicionarOcorrencia,
  transicoesPermitidas,
  type IncidentCategory,
  type IncidentSolution,
  type IncidentStatus,
  type SicoobOrderIncident,
  type SicoobOrderIncidentEvent,
} from '@/services/sicoob/incidentService';

const CATEGORIA_LABEL: Record<IncidentCategory, string> = {
  avaria: 'Avaria',
  falta: 'Falta de item',
  troca: 'Item trocado',
  atraso: 'Atraso',
  divergencia: 'Divergência',
};

const STATUS_LABEL: Record<IncidentStatus, string> = {
  aberta: 'Aberta',
  em_analise: 'Em análise',
  aguardando_cooperado: 'Aguardando cooperado',
  resolvida: 'Resolvida',
  recusada: 'Recusada',
  reaberta: 'Reaberta',
};

const SOLUCAO_LABEL: Record<IncidentSolution, string> = {
  reposicao: 'Reposição',
  coleta: 'Coleta',
  credito: 'Crédito',
  reembolso: 'Reembolso',
  sem_acao: 'Sem ação',
};

const STATUS_VARIANT: Record<IncidentStatus, 'default' | 'secondary' | 'destructive' | 'outline'> =
  {
    aberta: 'destructive',
    em_analise: 'default',
    aguardando_cooperado: 'outline',
    resolvida: 'secondary',
    recusada: 'secondary',
    reaberta: 'destructive',
  };

const DESCRICAO_MIN = 10;

/** Transicoes em que a observacao tem valor para quem le depois. */
function precisaDeNota(alvo: IncidentStatus | ''): boolean {
  return (
    alvo === 'resolvida' ||
    alvo === 'reaberta' ||
    alvo === 'recusada' ||
    alvo === 'aguardando_cooperado'
  );
}

/** Espelha as exigencias de `sicoob_transition_order_incident` antes do envio. */
function camposDeTransicaoOk({
  alvo,
  solucao,
  nota,
}: {
  alvo: IncidentStatus | '';
  solucao: IncidentSolution | '';
  nota: string;
}): boolean {
  if (!alvo) return false;
  if (alvo === 'resolvida' && !solucao) return false;
  if (alvo === 'reaberta' && nota.trim().length === 0) return false;
  return true;
}
const DESCRICAO_MAX = 4000;

interface OrderIncidentsPanelProps {
  orderId: string;
  items?: Array<{ id: string; product_name?: string | null; quantity?: number | null }>;
  disabled?: boolean;
}

interface IncidentFormProps {
  items: Array<{ id: string; product_name?: string | null; quantity?: number | null }>;
  categoria: IncidentCategory;
  itemId: string;
  descricao: string;
  pendente: boolean;
  onCategoria: (v: IncidentCategory) => void;
  onItem: (v: string) => void;
  onDescricao: (v: string) => void;
  onCancelar: () => void;
  onRegistrar: () => void;
}

function IncidentForm(p: IncidentFormProps) {
  const descricaoValida = p.descricao.trim().length >= DESCRICAO_MIN;
  return (
    <div className="space-y-3 rounded-lg border bg-muted/30 p-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label className="text-xs">Categoria</Label>
          <Select value={p.categoria} onValueChange={(v) => p.onCategoria(v as IncidentCategory)}>
            <SelectTrigger className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {INCIDENT_CATEGORIES.map((c) => (
                <SelectItem key={c} value={c} className="text-xs">
                  {CATEGORIA_LABEL[c]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Item (opcional)</Label>
          <Select
            value={p.itemId || 'todos'}
            onValueChange={(v) => p.onItem(v === 'todos' ? '' : v)}
          >
            <SelectTrigger className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos" className="text-xs">
                Pedido inteiro
              </SelectItem>
              {p.items.map((it) => (
                <SelectItem key={it.id} value={it.id} className="text-xs">
                  {it.product_name || 'Produto'} ({it.quantity ?? 0} un)
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-1">
        <Label className="text-xs">Descrição</Label>
        <Textarea
          value={p.descricao}
          onChange={(e) => p.onDescricao(e.target.value)}
          maxLength={DESCRICAO_MAX}
          rows={3}
          className="text-xs"
          placeholder="O que chegou errado, faltando ou danificado?"
        />
        <p className="text-[10px] text-muted-foreground">
          {p.descricao.trim().length}/{DESCRICAO_MIN} caracteres mínimos
        </p>
      </div>

      <div className="flex justify-end gap-2">
        <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={p.onCancelar}>
          Cancelar
        </Button>
        <Button
          size="sm"
          className="h-7 text-xs"
          disabled={!descricaoValida || p.pendente}
          onClick={p.onRegistrar}
        >
          {p.pendente && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
          Registrar
        </Button>
      </div>
    </div>
  );
}

function IncidentesHeader({
  total,

  disabled,
  onToggle,
}: {
  total: number;
  disabled?: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center justify-between">
      <h3 className="flex items-center gap-2 text-sm font-bold">
        <AlertTriangle className="h-4 w-4 text-destructive" />
        Ocorrências
        {total > 0 && (
          <Badge variant="secondary" className="text-[10px]">
            {total}
          </Badge>
        )}
      </h3>
      {!disabled && (
        <Button size="sm" variant="outline" onClick={onToggle} className="h-7 text-xs">
          <Plus className="mr-1 h-3 w-3" />
          Abrir ocorrência
        </Button>
      )}
    </div>
  );
}

function IncidentesPlaceholder({ carregando, vazio }: { carregando: boolean; vazio: boolean }) {
  if (carregando) {
    return (
      <div className="py-4 text-center">
        <Loader2 className="mx-auto h-4 w-4 animate-spin text-primary" />
      </div>
    );
  }
  if (!vazio) return null;
  return (
    <p className="text-xs text-muted-foreground">Nenhuma ocorrência registrada neste pedido.</p>
  );
}

function IncidentHistory({ eventos }: { eventos?: SicoobOrderIncidentEvent[] }) {
  if (!eventos || eventos.length === 0) return null;
  return (
    <div className="space-y-1">
      <p className="text-[10px] uppercase text-muted-foreground">Histórico</p>
      <ol className="space-y-1">
        {eventos.map((ev) => (
          <li key={ev.id} className="flex gap-2 text-[11px]">
            <span className="shrink-0 text-muted-foreground">
              {new Date(ev.created_at).toLocaleString('pt-BR')}
            </span>
            <span>
              {ev.from_status ? `${STATUS_LABEL[ev.from_status as IncidentStatus]} → ` : ''}
              <strong>{STATUS_LABEL[ev.to_status as IncidentStatus]}</strong>
              {ev.note ? ` — ${ev.note}` : ''}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function TransicaoCampos({
  alvo,
  solucao,
  nota,
  onSolucao,
  onNota,
}: {
  alvo: IncidentStatus | '';
  solucao: IncidentSolution | '';
  nota: string;
  onSolucao: (v: IncidentSolution | '') => void;
  onNota: (v: string) => void;
}) {
  const exigeSolucao = alvo === 'resolvida';
  const exigeNota = alvo === 'reaberta';
  const mostraNota = precisaDeNota(alvo);
  return (
    <>
      {exigeSolucao && (
        <Select value={solucao} onValueChange={(v) => onSolucao(v as IncidentSolution)}>
          <SelectTrigger className="h-8 text-xs">
            <SelectValue placeholder="Solução aplicada" />
          </SelectTrigger>
          <SelectContent>
            {INCIDENT_SOLUTIONS.map((s) => (
              <SelectItem key={s} value={s} className="text-xs">
                {SOLUCAO_LABEL[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      {mostraNota && (
        <Input
          value={nota}
          onChange={(e) => onNota(e.target.value)}
          className="h-8 text-xs"
          placeholder={exigeNota ? 'Motivo da discordância (obrigatório)' : 'Observação (opcional)'}
        />
      )}
    </>
  );
}

function IncidentActions({
  incidentId,
  status,
  disabled,
  onDone,
}: {
  incidentId: string;
  status: IncidentStatus;
  disabled?: boolean;
  onDone: () => void;
}) {
  const [alvo, setAlvo] = useState<IncidentStatus | ''>('');
  const [solucao, setSolucao] = useState<IncidentSolution | ''>('');
  const [nota, setNota] = useState('');

  const transicionar = useMutation({
    mutationFn: () =>
      transicionarOcorrencia({
        incidentId,
        toStatus: alvo as IncidentStatus,
        solucao: alvo === 'resolvida' ? (solucao as IncidentSolution) : null,
        note: nota || null,
      }),
    onSuccess: () => {
      toast.success(`Ocorrência atualizada para ${STATUS_LABEL[alvo as IncidentStatus]}.`);
      setAlvo('');
      setSolucao('');
      setNota('');
      onDone();
    },
    onError: (e: Error) => toast.error('Transição recusada', { description: e.message }),
  });

  const opcoes = transicoesPermitidas(status);
  if (disabled || opcoes.length === 0) return null;

  const podeConfirmar = camposDeTransicaoOk({ alvo, solucao, nota }) && !transicionar.isPending;

  return (
    <>
      <Separator />
      <div className="space-y-2">
        <Label className="text-xs">Próximo passo</Label>
        <Select value={alvo} onValueChange={(v) => setAlvo(v as IncidentStatus)}>
          <SelectTrigger className="h-8 text-xs">
            <SelectValue placeholder="Escolha a transição" />
          </SelectTrigger>
          <SelectContent>
            {opcoes.map((s) => (
              <SelectItem key={s} value={s} className="text-xs">
                {STATUS_LABEL[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <TransicaoCampos
          alvo={alvo}
          solucao={solucao}
          nota={nota}
          onSolucao={setSolucao}
          onNota={setNota}
        />

        <div className="flex justify-end">
          <Button
            size="sm"
            className="h-7 text-xs"
            disabled={!podeConfirmar}
            onClick={() => transicionar.mutate()}
          >
            {transicionar.isPending && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
            Confirmar
          </Button>
        </div>
      </div>
    </>
  );
}

export function OrderIncidentsPanel({ orderId, items = [], disabled }: OrderIncidentsPanelProps) {
  const qc = useQueryClient();
  const [formAberto, setFormAberto] = useState(false);
  const [categoria, setCategoria] = useState<IncidentCategory>('avaria');
  const [itemId, setItemId] = useState<string>('');
  const [descricao, setDescricao] = useState('');

  const chaveLista = ['sicoob', 'incidents', orderId];
  const { data: ocorrencias, isLoading } = useQuery({
    queryKey: chaveLista,
    queryFn: () => listarOcorrenciasDoPedido(orderId),
    enabled: !!orderId,
  });

  const abrir = useMutation({
    mutationFn: () => abrirOcorrencia({ orderId, categoria, descricao, itemId: itemId || null }),
    onSuccess: (inc) => {
      toast.success(`Ocorrência registrada${inc.protocol ? ` — protocolo ${inc.protocol}` : ''}.`);
      setDescricao('');
      setItemId('');
      setFormAberto(false);
      qc.invalidateQueries({ queryKey: chaveLista });
    },
    onError: (e: Error) =>
      toast.error('Não foi possível abrir a ocorrência', { description: e.message }),
  });

  return (
    <div className="space-y-3">
      {formAberto && (
        <IncidentForm
          items={items}
          categoria={categoria}
          itemId={itemId}
          descricao={descricao}
          pendente={abrir.isPending}
          onCategoria={setCategoria}
          onItem={setItemId}
          onDescricao={setDescricao}
          onCancelar={() => setFormAberto(false)}
          onRegistrar={() => abrir.mutate()}
        />
      )}

      <IncidentesHeader
        total={ocorrencias?.length ?? 0}
        disabled={disabled}
        onToggle={() => setFormAberto((v) => !v)}
      />

      <IncidentesPlaceholder
        carregando={isLoading}
        vazio={!isLoading && (ocorrencias?.length ?? 0) === 0 && !formAberto}
      />

      <div className="space-y-2">
        {ocorrencias?.map((oc) => (
          <IncidentCard key={oc.id} incident={oc} orderId={orderId} disabled={disabled} />
        ))}
      </div>
    </div>
  );
}

function IncidentCard({
  incident,
  orderId,
  disabled,
}: {
  incident: SicoobOrderIncident;
  orderId: string;
  disabled?: boolean;
}) {
  const qc = useQueryClient();
  const [aberto, setAberto] = useState(false);
  const chaveLista = ['sicoob', 'incidents', orderId];
  const { data: eventos } = useQuery({
    queryKey: ['sicoob', 'incident-events', incident.id],
    queryFn: () => listarEventosDaOcorrencia(incident.id),
    enabled: aberto,
  });

  return (
    <div className="rounded-lg border">
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        className="flex w-full items-center gap-2 p-2 text-left hover:bg-muted/40"
      >
        {aberto ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
        <Badge variant={STATUS_VARIANT[incident.status]} className="text-[10px]">
          {STATUS_LABEL[incident.status]}
        </Badge>
        <span className="text-xs font-medium">{CATEGORIA_LABEL[incident.categoria]}</span>
        {incident.protocol && (
          <span className="text-[10px] text-muted-foreground">#{incident.protocol}</span>
        )}
        <span className="ml-auto text-[10px] text-muted-foreground">
          {new Date(incident.created_at).toLocaleDateString('pt-BR')}
        </span>
      </button>

      {aberto && (
        <div className="space-y-3 border-t p-3">
          <p className="whitespace-pre-wrap text-xs">{incident.descricao}</p>

          {incident.solucao && (
            <p className="text-xs">
              <span className="text-muted-foreground">Solução: </span>
              <span className="font-medium">{SOLUCAO_LABEL[incident.solucao]}</span>
              {incident.solucao_detalhe ? ` — ${incident.solucao_detalhe}` : ''}
            </p>
          )}

          {incident.discordancia_motivo && (
            <p className="text-xs text-destructive">Discordância: {incident.discordancia_motivo}</p>
          )}

          <IncidentHistory eventos={eventos} />

          <IncidentActions
            incidentId={incident.id}
            status={incident.status}
            disabled={disabled}
            onDone={() => {
              qc.invalidateQueries({ queryKey: chaveLista });
              qc.invalidateQueries({ queryKey: ['sicoob', 'incident-events', incident.id] });
            }}
          />
        </div>
      )}
    </div>
  );
}
