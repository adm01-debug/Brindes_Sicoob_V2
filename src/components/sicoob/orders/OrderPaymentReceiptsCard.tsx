import { useEffect, useState } from 'react';
import { AlertCircle, ExternalLink, Loader2, Receipt } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import {
  useOrderPaymentReceipts,
  type OrderPaymentReceipt,
  type RegisterOrderPaymentReceiptInput,
} from '@/hooks/orders/extensions/useOrderPaymentReceipts';

const BUCKET_DOCUMENTOS = 'sicoob-order-documents';
const SEM_INFORMACAO = '—';
const LISTA_VAZIA = 'Nenhuma baixa registrada.';

type ChaveCampo = 'valor' | 'data' | 'metodo' | 'referencia' | 'comprovante' | 'observacao';

interface DefinicaoCampo {
  chave: ChaveCampo;
  id: string;
  rotulo: string;
  placeholder?: string;
  tipo?: string;
  inputMode?: 'decimal';
}

const CAMPOS: readonly DefinicaoCampo[] = [
  {
    chave: 'valor',
    id: 'baixa-valor',
    rotulo: 'Valor recebido',
    placeholder: '0,00',
    inputMode: 'decimal',
  },
  { chave: 'data', id: 'baixa-data', rotulo: 'Data do recebimento', tipo: 'date' },
  {
    chave: 'metodo',
    id: 'baixa-metodo',
    rotulo: 'Meio de pagamento',
    placeholder: 'Ex.: PIX, boleto, TED',
  },
  {
    chave: 'referencia',
    id: 'baixa-referencia',
    rotulo: 'Referência',
    placeholder: 'ID da conciliação',
  },
  {
    chave: 'comprovante',
    id: 'baixa-comprovante',
    rotulo: 'Link do comprovante',
    placeholder: 'URL do comprovante ou caminho no cofre do pedido',
  },
  { chave: 'observacao', id: 'baixa-observacao', rotulo: 'Observação', placeholder: 'Opcional' },
];

const CAMPOS_VAZIOS: Record<ChaveCampo, string> = {
  valor: '',
  data: '',
  metodo: '',
  referencia: '',
  comprovante: '',
  observacao: '',
};

function moeda(valor: number): string {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/** payment_date é `date`: formatar no fuso local jogaria a data um dia para trás. */
function dataDaBaixa(valor: string): string {
  return new Date(`${valor}T12:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' });
}

/**
 * receipt_url guarda ou um endereço externo (comprovante do banco) ou um caminho do
 * cofre do pedido. A leitura do cofre é assinada na hora, como em OrderLogisticsTab.
 */
function useEnderecoDoComprovante(receiptUrl: string | null): string | null {
  const [endereco, setEndereco] = useState<string | null>(null);
  useEffect(() => {
    if (!receiptUrl) {
      setEndereco(null);
      return undefined;
    }
    if (/^https?:\/\//i.test(receiptUrl)) {
      setEndereco(receiptUrl);
      return undefined;
    }
    let ativo = true;
    void supabase.storage
      .from(BUCKET_DOCUMENTOS)
      .createSignedUrl(receiptUrl, 10 * 60)
      .then(({ data, error }) => {
        if (ativo && !error) setEndereco(data.signedUrl);
      });
    return () => {
      ativo = false;
    };
  }, [receiptUrl]);
  return endereco;
}

function Comprovante({ receiptUrl }: { receiptUrl: string | null }) {
  const endereco = useEnderecoDoComprovante(receiptUrl);
  if (!receiptUrl) {
    return <span className="text-xs text-muted-foreground">Sem comprovante anexado</span>;
  }
  if (!endereco) {
    return <span className="text-xs text-muted-foreground">Abrindo comprovante…</span>;
  }
  return (
    <a
      href={endereco}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 text-xs font-medium text-primary underline"
    >
      Ver comprovante <ExternalLink className="h-3 w-3" />
    </a>
  );
}

function LinhaBaixa({ receipt }: { receipt: OrderPaymentReceipt }) {
  return (
    <li className="rounded-lg border border-border/60 p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-lg font-bold">{moeda(Number(receipt.amount))}</p>
        <p className="text-sm text-muted-foreground">{dataDaBaixa(receipt.payment_date)}</p>
      </div>
      <p className="mt-1 text-xs uppercase text-muted-foreground">
        {receipt.payment_method} · referência {receipt.reference || SEM_INFORMACAO}
      </p>
      {receipt.notes && <p className="mt-1 text-xs text-foreground/80">{receipt.notes}</p>}
      <div className="mt-2">
        <Comprovante receiptUrl={receipt.receipt_url} />
      </div>
    </li>
  );
}

interface CorpoProps {
  receipts: OrderPaymentReceipt[] | undefined;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
}

function FalhaDeLeitura({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="space-y-2 rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive"
    >
      <p className="flex items-center gap-2 font-medium">
        <AlertCircle className="h-4 w-4" /> Não foi possível carregar as baixas
      </p>
      <p className="text-xs">
        Isto não é uma lista vazia:{' '}
        {error instanceof Error ? error.message : 'falha ao consultar os pagamentos.'}
      </p>
      <Button type="button" size="sm" variant="outline" onClick={onRetry}>
        Tentar de novo
      </Button>
    </div>
  );
}

function CorpoBaixas({ receipts, isLoading, error, onRetry }: CorpoProps) {
  if (isLoading) {
    return (
      <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Carregando baixas…
      </p>
    );
  }
  if (error) return <FalhaDeLeitura error={error} onRetry={onRetry} />;
  if (!receipts?.length) {
    return <p className="py-6 text-sm text-muted-foreground">{LISTA_VAZIA}</p>;
  }
  return (
    <ul className="space-y-2">
      {receipts.map((receipt) => (
        <LinhaBaixa key={receipt.id} receipt={receipt} />
      ))}
    </ul>
  );
}

function useFormularioBaixa() {
  const [campos, setCampos] = useState<Record<ChaveCampo, string>>(CAMPOS_VAZIOS);
  const numerico = Number(campos.valor.replace(',', '.'));
  return {
    campos,
    alterar: (chave: ChaveCampo, valor: string) =>
      setCampos((atual) => ({ ...atual, [chave]: valor })),
    valido:
      Number.isFinite(numerico) &&
      numerico > 0 &&
      Boolean(campos.data) &&
      campos.metodo.trim().length > 0,
    limpar: () => setCampos(CAMPOS_VAZIOS),
    payload: (): RegisterOrderPaymentReceiptInput => ({
      amount: numerico,
      paymentDate: campos.data,
      paymentMethod: campos.metodo.trim(),
      reference: campos.referencia.trim() || null,
      receiptUrl: campos.comprovante.trim() || null,
      notes: campos.observacao.trim() || null,
    }),
  };
}

interface CampoProps extends Omit<DefinicaoCampo, 'chave'> {
  valor: string;
  onChange: (valor: string) => void;
}

function Campo({ id, rotulo, valor, onChange, placeholder, tipo, inputMode }: CampoProps) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{rotulo}</Label>
      <Input
        id={id}
        type={tipo}
        inputMode={inputMode}
        placeholder={placeholder}
        value={valor}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

interface FormularioProps {
  formulario: ReturnType<typeof useFormularioBaixa>;
  isPending: boolean;
  onSubmit: () => void;
}

function FormularioBaixa({ formulario, isPending, onSubmit }: FormularioProps) {
  return (
    <div className="space-y-3 rounded-lg border border-border/60 p-3">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {CAMPOS.map(({ chave, ...definicao }) => (
          <Campo
            key={definicao.id}
            {...definicao}
            valor={formulario.campos[chave]}
            onChange={(valor) => formulario.alterar(chave, valor)}
          />
        ))}
      </div>
      <Button type="button" onClick={onSubmit} disabled={!formulario.valido || isPending}>
        {isPending ? 'Registrando…' : 'Registrar baixa'}
      </Button>
    </div>
  );
}

/**
 * Baixas de pagamento do pedido (order_payments): o dinheiro que entrou, com data,
 * meio, referência e comprovante. A lista de parcelas acima é o previsto.
 */
export function OrderPaymentReceiptsCard({ orderId }: { orderId: string }) {
  const { receipts, isLoading, error, refetch, registerReceipt } = useOrderPaymentReceipts(orderId);
  const formulario = useFormularioBaixa();

  const registrar = async () => {
    try {
      await registerReceipt.mutateAsync(formulario.payload());
      formulario.limpar();
    } catch {
      // O mutation já traduz a negação da RLS e mantém o formulário preenchido.
    }
  };

  return (
    <Card className="border-[1.5px]">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Receipt className="h-5 w-5" /> Baixas de pagamento recebidas
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <FormularioBaixa
          formulario={formulario}
          isPending={registerReceipt.isPending}
          onSubmit={() => void registrar()}
        />
        <CorpoBaixas
          receipts={receipts}
          isLoading={isLoading}
          error={error}
          onRetry={() => void refetch()}
        />
      </CardContent>
    </Card>
  );
}
