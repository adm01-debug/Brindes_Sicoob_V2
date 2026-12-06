import { useState } from 'react';
import { AlertCircle, ExternalLink, Loader2, PackageCheck } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  useOrderLogisticsTracking,
  type OrderLogisticsTracking,
  type SaveOrderLogisticsTrackingInput,
} from '@/hooks/orders/extensions/useOrderLogisticsTracking';

const SEM_INFORMACAO = 'não informado';
const VAZIO = 'Nenhum detalhe de entrega informado.';

type ChaveCampo = 'recebedor' | 'peso' | 'volumes' | 'rastreio' | 'observacao';

interface DefinicaoCampo {
  chave: ChaveCampo;
  id: string;
  rotulo: string;
  placeholder?: string;
  inputMode?: 'decimal' | 'numeric';
}

const CAMPOS: readonly DefinicaoCampo[] = [
  {
    chave: 'recebedor',
    id: 'entrega-recebedor',
    rotulo: 'Quem recebeu',
    placeholder: 'Nome de quem assinou',
  },
  {
    chave: 'peso',
    id: 'entrega-peso',
    rotulo: 'Peso (kg)',
    placeholder: '0,0',
    inputMode: 'decimal',
  },
  {
    chave: 'volumes',
    id: 'entrega-volumes',
    rotulo: 'Volumes',
    placeholder: '1',
    inputMode: 'numeric',
  },
  {
    chave: 'rastreio',
    id: 'entrega-rastreio',
    rotulo: 'Link de rastreio da transportadora',
    placeholder: 'https://',
  },
  {
    chave: 'observacao',
    id: 'entrega-observacao',
    rotulo: 'Observação da entrega',
    placeholder: 'Opcional',
  },
];

function numeroOuNulo(valor: string): number | null {
  const limpo = valor.replace(',', '.').trim();
  if (!limpo) return null;
  const numero = Number(limpo);
  return Number.isFinite(numero) ? numero : null;
}

function inteiroOuNulo(valor: string): number | null {
  const numero = numeroOuNulo(valor);
  return numero === null ? null : Math.trunc(numero);
}

function textoOuNulo(valor: string): string | null {
  return valor.trim() || null;
}

function numeroParaCampo(valor: number | null | undefined): string {
  return valor === null || valor === undefined ? '' : String(valor);
}

function valoresIniciais(tracking: OrderLogisticsTracking | null): Record<ChaveCampo, string> {
  return {
    recebedor: tracking?.recipient_name ?? '',
    peso: numeroParaCampo(tracking?.weight_kg),
    volumes: numeroParaCampo(tracking?.volumes),
    rastreio: tracking?.carrier_url ?? '',
    observacao: tracking?.notes ?? '',
  };
}

function LinkDeRastreio({ url }: { url: string | null }) {
  if (!url) return <span className="text-sm text-muted-foreground">{SEM_INFORMACAO}</span>;
  if (!/^https?:\/\//i.test(url)) return <span className="text-sm">{url}</span>;
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 text-sm font-medium text-primary underline"
    >
      Acompanhar na transportadora <ExternalLink className="h-3 w-3" />
    </a>
  );
}

function Resumo({ tracking }: { tracking: OrderLogisticsTracking }) {
  const peso = tracking.weight_kg === null ? SEM_INFORMACAO : `${tracking.weight_kg} kg`;
  const volumes = tracking.volumes === null ? SEM_INFORMACAO : `${tracking.volumes}`;
  return (
    <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div>
        <dt className="text-xs uppercase text-muted-foreground">Quem recebeu</dt>
        <dd className="text-sm font-medium">{tracking.recipient_name || SEM_INFORMACAO}</dd>
      </div>
      <div>
        <dt className="text-xs uppercase text-muted-foreground">Peso</dt>
        <dd className="text-sm font-medium">{peso}</dd>
      </div>
      <div>
        <dt className="text-xs uppercase text-muted-foreground">Volumes</dt>
        <dd className="text-sm font-medium">{volumes}</dd>
      </div>
      <div>
        <dt className="text-xs uppercase text-muted-foreground">Rastreio</dt>
        <dd>
          <LinkDeRastreio url={tracking.carrier_url} />
        </dd>
      </div>
      {tracking.notes && (
        <div className="sm:col-span-2">
          <dt className="text-xs uppercase text-muted-foreground">Observação</dt>
          <dd className="text-sm">{tracking.notes}</dd>
        </div>
      )}
    </dl>
  );
}

function FalhaDeLeitura({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="space-y-2 rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive"
    >
      <p className="flex items-center gap-2 font-medium">
        <AlertCircle className="h-4 w-4" /> Não foi possível carregar os detalhes de entrega
      </p>
      <p className="text-xs">
        Isto não é ausência de dado:{' '}
        {error instanceof Error ? error.message : 'falha ao consultar a entrega.'}
      </p>
      <Button type="button" size="sm" variant="outline" onClick={onRetry}>
        Tentar de novo
      </Button>
    </div>
  );
}

interface FormularioProps {
  valores: Record<ChaveCampo, string>;
  isPending: boolean;
  onChange: (chave: ChaveCampo, valor: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
}

function FormularioEntrega({ valores, isPending, onChange, onSubmit, onCancel }: FormularioProps) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {CAMPOS.map((campo) => (
          <div key={campo.id} className="space-y-1">
            <Label htmlFor={campo.id}>{campo.rotulo}</Label>
            <Input
              id={campo.id}
              inputMode={campo.inputMode}
              placeholder={campo.placeholder}
              value={valores[campo.chave]}
              onChange={(event) => onChange(campo.chave, event.target.value)}
            />
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <Button type="button" onClick={onSubmit} disabled={isPending}>
          {isPending ? 'Salvando…' : 'Salvar detalhes'}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel} disabled={isPending}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}

interface CorpoProps {
  tracking: OrderLogisticsTracking | null;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
}

function CorpoEntrega({ tracking, isLoading, error, onRetry }: CorpoProps) {
  if (isLoading) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Carregando detalhes da entrega…
      </p>
    );
  }
  if (error) return <FalhaDeLeitura error={error} onRetry={onRetry} />;
  if (tracking) return <Resumo tracking={tracking} />;
  return <p className="text-sm text-muted-foreground">{VAZIO}</p>;
}

function useEdicaoEntrega(
  saveTracking: ReturnType<typeof useOrderLogisticsTracking>['saveTracking'],
) {
  const [valores, setValores] = useState<Record<ChaveCampo, string> | null>(null);

  const salvar = async () => {
    if (!valores) return;
    const payload: SaveOrderLogisticsTrackingInput = {
      recipientName: textoOuNulo(valores.recebedor),
      weightKg: numeroOuNulo(valores.peso),
      volumes: inteiroOuNulo(valores.volumes),
      carrierUrl: textoOuNulo(valores.rastreio),
      notes: textoOuNulo(valores.observacao),
    };
    try {
      await saveTracking.mutateAsync(payload);
      setValores(null);
    } catch {
      // O mutation já traduz a negação da RLS e mantém o formulário aberto.
    }
  };

  return {
    valores,
    abrir: (tracking: OrderLogisticsTracking | null) => setValores(valoresIniciais(tracking)),
    fechar: () => setValores(null),
    alterar: (chave: ChaveCampo, valor: string) =>
      setValores((atual) => (atual ? { ...atual, [chave]: valor } : atual)),
    salvar,
  };
}

/**
 * Detalhes de entrega do pedido (order_logistics_tracking): peso, volumes, quem
 * recebeu e o link de rastreio da transportadora — campos que não existem em
 * order_logistics nem em sicoob_order_shipments.
 */
export function OrderDeliveryDetailsCard({
  orderId,
  canManage,
}: {
  orderId: string;
  canManage: boolean;
}) {
  const { tracking, isLoading, error, refetch, saveTracking } = useOrderLogisticsTracking(orderId);
  const edicao = useEdicaoEntrega(saveTracking);
  const podeEditar = !isLoading && !error && canManage && !edicao.valores;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <PackageCheck className="h-5 w-5" /> Detalhes da entrega
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <CorpoEntrega
          tracking={tracking}
          isLoading={isLoading}
          error={error}
          onRetry={() => void refetch()}
        />
        {podeEditar && (
          <Button type="button" variant="outline" size="sm" onClick={() => edicao.abrir(tracking)}>
            {tracking ? 'Editar detalhes' : 'Informar detalhes'}
          </Button>
        )}
        {edicao.valores && (
          <FormularioEntrega
            valores={edicao.valores}
            isPending={saveTracking.isPending}
            onChange={edicao.alterar}
            onSubmit={() => void edicao.salvar()}
            onCancel={edicao.fechar}
          />
        )}
      </CardContent>
    </Card>
  );
}
