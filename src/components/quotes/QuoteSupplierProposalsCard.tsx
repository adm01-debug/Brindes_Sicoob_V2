import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAuth } from '@/contexts/AuthContext';
import {
  criarProposta,
  excluirProposta,
  lerExcecaoAtiva,
  lerStatusConcorrencia,
  listarPropostas,
  MINIMO_DE_PROPOSTAS,
  ordenarPorTotal,
  registrarExcecao,
  revogarExcecao,
  ultimaVersaoPorFornecedor,
  type CategoriaMotivo,
  type SingleSupplierException,
  type SupplierProposal,
} from '@/services/sicoob/supplierProposalService';

const ROTULO_MOTIVO: Record<CategoriaMotivo, string> = {
  fornecedor_exclusivo: 'Fornecedor exclusivo',
  prazo_improrrogavel: 'Prazo improrrogável',
  emergencia: 'Emergência',
  contrato_vigente: 'Contrato vigente',
  outro: 'Outro',
};

const MOEDA = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

function formatarMoeda(valor: number): string {
  return MOEDA.format(valor);
}

function PropostaRow({
  proposta,
  onRemove,
  removendo,
}: {
  proposta: SupplierProposal;
  onRemove: (id: string) => void;
  removendo: boolean;
}) {
  return (
    <li className="flex items-center justify-between gap-2 border-b py-1 last:border-0">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{proposta.fornecedor_nome}</p>
        <p className="text-xs text-muted-foreground">
          v{proposta.versao} · {proposta.quantidade} un · prazo{' '}
          {proposta.prazo_entrega_dias ? `${proposta.prazo_entrega_dias} dias` : 'não informado'}
          {proposta.validade ? ` · válida até ${proposta.validade}` : ''}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-sm tabular-nums">{formatarMoeda(proposta.total_geral)}</span>
        <Button
          size="icon"
          variant="ghost"
          disabled={removendo}
          onClick={() => onRemove(proposta.id)}
          aria-label={`Excluir proposta de ${proposta.fornecedor_nome}`}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </li>
  );
}

function FormularioDeProposta({ quoteId, onSalvo }: { quoteId: string; onSalvo: () => void }) {
  const [fornecedor, setFornecedor] = useState('');
  const [quantidade, setQuantidade] = useState('');
  const [valorUnitario, setValorUnitario] = useState('');
  const [tributos, setTributos] = useState('');
  const [frete, setFrete] = useState('');
  const [validade, setValidade] = useState('');
  const [prazoEntrega, setPrazoEntrega] = useState('');

  const mutacao = useMutation({
    mutationFn: () =>
      criarProposta({
        quote_id: quoteId,
        fornecedor_nome: fornecedor.trim(),
        quantidade: Number(quantidade),
        valor_unitario: Number(valorUnitario),
        tributos: tributos ? Number(tributos) : 0,
        frete: frete ? Number(frete) : 0,
        validade: validade || null,
        prazo_entrega_dias: prazoEntrega ? Number(prazoEntrega) : null,
      }),
    onSuccess: () => {
      toast.success('Proposta registrada.');
      setFornecedor('');
      setQuantidade('');
      setValorUnitario('');
      setTributos('');
      setFrete('');
      setValidade('');
      setPrazoEntrega('');
      onSalvo();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Falha ao registrar proposta.'),
  });

  const podeSalvar =
    fornecedor.trim().length > 0 && Number(quantidade) > 0 && Number(valorUnitario) >= 0;

  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <div className="space-y-1 sm:col-span-2">
        <Label htmlFor="proposta-fornecedor">Fornecedor</Label>
        <Input
          id="proposta-fornecedor"
          value={fornecedor}
          onChange={(e) => setFornecedor(e.target.value)}
          placeholder="Nome do fornecedor"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="proposta-qtd">Quantidade</Label>
        <Input
          id="proposta-qtd"
          type="number"
          min="1"
          value={quantidade}
          onChange={(e) => setQuantidade(e.target.value)}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="proposta-unit">Valor unitário</Label>
        <Input
          id="proposta-unit"
          type="number"
          min="0"
          step="0.01"
          value={valorUnitario}
          onChange={(e) => setValorUnitario(e.target.value)}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="proposta-trib">Tributos (R$)</Label>
        <Input
          id="proposta-trib"
          type="number"
          min="0"
          step="0.01"
          value={tributos}
          onChange={(e) => setTributos(e.target.value)}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="proposta-frete">Frete (R$)</Label>
        <Input
          id="proposta-frete"
          type="number"
          min="0"
          step="0.01"
          value={frete}
          onChange={(e) => setFrete(e.target.value)}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="proposta-validade">Validade</Label>
        <Input
          id="proposta-validade"
          type="date"
          value={validade}
          onChange={(e) => setValidade(e.target.value)}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="proposta-prazo">Prazo de entrega (dias)</Label>
        <Input
          id="proposta-prazo"
          type="number"
          min="0"
          value={prazoEntrega}
          onChange={(e) => setPrazoEntrega(e.target.value)}
        />
      </div>
      <div className="sm:col-span-2">
        <Button
          size="sm"
          disabled={!podeSalvar || mutacao.isPending}
          onClick={() => mutacao.mutate()}
        >
          <Plus className="mr-2 h-4 w-4" />
          {mutacao.isPending ? 'Registrando…' : 'Registrar proposta'}
        </Button>
      </div>
    </div>
  );
}

function FormularioDeExcecao({ quoteId, onSalvo }: { quoteId: string; onSalvo: () => void }) {
  const { user } = useAuth();
  const [fornecedor, setFornecedor] = useState('');
  const [justificativa, setJustificativa] = useState('');
  const [motivo, setMotivo] = useState<CategoriaMotivo>('fornecedor_exclusivo');

  const mutacao = useMutation({
    mutationFn: () => {
      if (!user) throw new Error('Sessão expirada.');
      return registrarExcecao({
        quote_id: quoteId,
        fornecedor_nome: fornecedor.trim(),
        justificativa,
        categoria_motivo: motivo,
        autorizado_por: user.id,
        autorizado_por_nome: user.email ?? null,
      });
    },
    onSuccess: () => {
      toast.success('Exceção registrada.');
      onSalvo();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Falha ao registrar exceção.'),
  });

  return (
    <div className="space-y-2 rounded-md border border-destructive/40 p-3">
      <p className="flex items-center gap-2 text-sm font-medium">
        <ShieldAlert className="h-4 w-4 text-destructive" />
        Contratar com fornecedor único
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="excecao-fornecedor">Fornecedor</Label>
          <Input
            id="excecao-fornecedor"
            value={fornecedor}
            onChange={(e) => setFornecedor(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="excecao-motivo">Motivo</Label>
          <Select value={motivo} onValueChange={(v) => setMotivo(v as CategoriaMotivo)}>
            <SelectTrigger id="excecao-motivo">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(ROTULO_MOTIVO) as CategoriaMotivo[]).map((m) => (
                <SelectItem key={m} value={m}>
                  {ROTULO_MOTIVO[m]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="excecao-justificativa">Justificativa (mínimo 30 caracteres)</Label>
          <Textarea
            id="excecao-justificativa"
            value={justificativa}
            onChange={(e) => setJustificativa(e.target.value)}
            rows={3}
          />
        </div>
      </div>
      <Button
        size="sm"
        variant="destructive"
        disabled={
          mutacao.isPending || !fornecedor.trim() || justificativa.trim().length < 30 || !user
        }
        onClick={() => mutacao.mutate()}
      >
        Registrar exceção
      </Button>
    </div>
  );
}

function StatusDeConcorrencia({
  status,
}: {
  status: { propostas_distintas: number; minimo_esperado: number; tem_excecao: boolean; conforme: boolean };
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant={status.conforme ? 'default' : 'destructive'}>
        {status.propostas_distintas} de {status.minimo_esperado} fornecedores
      </Badge>
      {status.tem_excecao && <Badge variant="secondary">Exceção vigente</Badge>}
      {!status.conforme && !status.tem_excecao && (
        <span className="text-xs text-muted-foreground">
          Faltam propostas ou uma exceção registrada.
        </span>
      )}
    </div>
  );
}

function ListaDePropostas({
  propostas,
  removendo,
  onRemove,
}: {
  propostas: SupplierProposal[];
  removendo: boolean;
  onRemove: (id: string) => void;
}) {
  if (propostas.length === 0) {
    return <p className="text-sm text-muted-foreground">Nenhuma proposta registrada.</p>;
  }
  return (
    <ul>
      {propostas.map((p) => (
        <PropostaRow key={p.id} proposta={p} removendo={removendo} onRemove={onRemove} />
      ))}
    </ul>
  );
}

function BlocoDeExcecao({
  quoteId,
  excecao,
  onInvalidar,
}: {
  quoteId: string;
  excecao: SingleSupplierException | null;
  onInvalidar: () => void;
}) {
  const revogar = useMutation({
    mutationFn: (id: string) => revogarExcecao(id, 'revogada'),
    onSuccess: () => {
      toast.success('Exceção revogada.');
      onInvalidar();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Falha ao revogar.'),
  });

  if (!excecao) return <FormularioDeExcecao quoteId={quoteId} onSalvo={onInvalidar} />;

  return (
    <div className="rounded-md border p-3 text-sm">
      <p className="font-medium">
        Exceção vigente — {ROTULO_MOTIVO[excecao.categoria_motivo]} ({excecao.fornecedor_nome})
      </p>
      <p className="text-muted-foreground">{excecao.justificativa}</p>
      <Button
        size="sm"
        variant="ghost"
        disabled={revogar.isPending}
        onClick={() => revogar.mutate(excecao.id)}
      >
        Revogar exceção
      </Button>
    </div>
  );
}

export function QuoteSupplierProposalsCard({ quoteId }: { quoteId: string }) {
  const queryClient = useQueryClient();
  const [formAberto, setFormAberto] = useState(false);
  const chave = ['sicoob-supplier-proposals', quoteId];

  const propostasQuery = useQuery({
    queryKey: chave,
    queryFn: () => listarPropostas(quoteId),
  });
  const statusQuery = useQuery({
    queryKey: ['sicoob-competition', quoteId],
    queryFn: () => lerStatusConcorrencia(quoteId),
  });
  const excecaoQuery = useQuery({
    queryKey: ['sicoob-exception', quoteId],
    queryFn: () => lerExcecaoAtiva(quoteId),
  });

  const invalidar = () => {
    void queryClient.invalidateQueries({ queryKey: chave });
    void queryClient.invalidateQueries({ queryKey: ['sicoob-competition', quoteId] });
    void queryClient.invalidateQueries({ queryKey: ['sicoob-exception', quoteId] });
  };

  const remover = useMutation({
    mutationFn: (id: string) => excluirProposta(id),
    onSuccess: () => {
      toast.success('Proposta excluída.');
      invalidar();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Falha ao excluir.'),
  });

  const propostas = propostasQuery.data ?? [];
  const ultimas = ordenarPorTotal(ultimaVersaoPorFornecedor(propostas));
  const status = statusQuery.data;
  const excecao = excecaoQuery.data;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Building2 className="h-4 w-4" />
          Propostas de fornecedores
        </CardTitle>
        <CardDescription>
          A governança de compras exige pelo menos {MINIMO_DE_PROPOSTAS} fornecedores distintos para
          comprovar concorrência. Contratar com fornecedor único exige uma exceção justificada.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {status && <StatusDeConcorrencia status={status} />}

        {propostasQuery.isLoading && <p className="text-sm text-muted-foreground">Carregando…</p>}

        {!propostasQuery.isLoading && (
          <ListaDePropostas
            propostas={ultimas}
            removendo={remover.isPending}
            onRemove={(id) => remover.mutate(id)}
          />
        )}

        {formAberto ? (
          <FormularioDeProposta
            quoteId={quoteId}
            onSalvo={() => {
              invalidar();
              setFormAberto(false);
            }}
          />
        ) : (
          <Button size="sm" variant="outline" onClick={() => setFormAberto(true)}>
            <Plus className="mr-2 h-4 w-4" /> Nova proposta
          </Button>
        )}

        {(excecao || (status && !status.conforme)) && (
          <BlocoDeExcecao quoteId={quoteId} excecao={excecao ?? null} onInvalidar={invalidar} />
        )}
      </CardContent>
    </Card>
  );
}
