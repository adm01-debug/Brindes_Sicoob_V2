/**
 * SIC-027 — remanejamento de verba entre PAs da mesma cooperativa.
 *
 * Existe porque um PA sem saldo travava o pedido mesmo com outro PA da mesma
 * Singular com sobra, e a única saída era o gestor de compras editar a verba.
 */
import { useMemo, useState } from 'react';
import { ArrowRightLeft } from 'lucide-react';
import { toast } from 'sonner';
import { PageSEO } from '@/components/seo/PageSEO';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import {
  competenciaAtual,
  usePasDaCooperativa,
  useRemanejamentosDaCooperativa,
  useRemanejarVerba,
  validarRemanejamento,
  type PaDaCooperativa,
  type RemanejamentoVerba,
} from '@/hooks/sicoob/useRemanejamentoVerba';

const formatarMoeda = (valor: number) =>
  valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const MESES = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];

function useCooperativas() {
  return useQuery({
    queryKey: ['admin', 'cooperativas-ativas'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('cooperativas')
        .select('id, nome, codigo')
        .eq('is_active', true)
        .order('nome');
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });
}

function SeletorDePa({
  id,
  rotulo,
  valor,
  pas,
  onMudar,
}: {
  id: string;
  rotulo: string;
  valor: string;
  pas: PaDaCooperativa[];
  onMudar: (novo: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{rotulo}</Label>
      <Select value={valor || undefined} onValueChange={onMudar}>
        <SelectTrigger id={id}>
          <SelectValue placeholder="Selecione o posto" />
        </SelectTrigger>
        <SelectContent>
          {pas.map((pa) => (
            <SelectItem key={pa.id} value={pa.id}>
              {pa.nome} ({pa.codigo})
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function FormularioRemanejamento({ pas, cooperativaId }: { pas: PaDaCooperativa[]; cooperativaId: string }) {
  const [origemPaId, setOrigemPaId] = useState('');
  const [destinoPaId, setDestinoPaId] = useState('');
  const [valor, setValor] = useState('');
  const [motivo, setMotivo] = useState('');
  const [competencia, setCompetencia] = useState(competenciaAtual);
  const remanejar = useRemanejarVerba();

  const enviar = () => {
    const erro = validarRemanejamento({ origemPaId, destinoPaId, valor, motivo });
    if (erro) {
      toast.error(erro);
      return;
    }
    remanejar.mutate(
      {
        origemPaId,
        destinoPaId,
        ano: competencia.ano,
        mes: competencia.mes,
        valor: Number(valor.trim().replace(',', '.')),
        motivo: motivo.trim(),
      },
      {
        onSuccess: () => {
          toast.success('Verba remanejada entre os postos.');
          setOrigemPaId('');
          setDestinoPaId('');
          setValor('');
          setMotivo('');
        },
        onError: (erroRpc) =>
          toast.error(erroRpc instanceof Error ? erroRpc.message : 'Falha ao remanejar verba.'),
      },
    );
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="remanejamento-mes">Competência</Label>
          <div className="flex gap-2">
            <Select
              value={MESES[competencia.mes - 1]}
              onValueChange={(mes) => setCompetencia({ ...competencia, mes: Number(mes) })}
            >
              <SelectTrigger className="w-24" aria-label="Mês">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MESES.map((mes) => (
                  <SelectItem key={mes} value={mes}>
                    {mes}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              id="remanejamento-mes"
              aria-label="Ano"
              className="w-28"
              value={competencia.ano}
              inputMode="numeric"
              onChange={(evento) => {
                const ano = Number(evento.target.value);
                if (Number.isFinite(ano) && ano > 2000) setCompetencia({ ...competencia, ano });
              }}
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="remanejamento-valor">Valor a transferir (R$)</Label>
          <Input
            id="remanejamento-valor"
            value={valor}
            onChange={(evento) => setValor(evento.target.value)}
            placeholder="0,00"
            inputMode="decimal"
          />
        </div>
        <SeletorDePa id="remanejamento-origem" rotulo="De (cedente)" valor={origemPaId} pas={pas} onMudar={setOrigemPaId} />
        <SeletorDePa id="remanejamento-destino" rotulo="Para (recebedor)" valor={destinoPaId} pas={pas} onMudar={setDestinoPaId} />
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="remanejamento-motivo">Motivo</Label>
          <Input
            id="remanejamento-motivo"
            value={motivo}
            onChange={(evento) => setMotivo(evento.target.value)}
            placeholder="Ex.: PA sem saldo para pedido aprovado da campanha de fim de ano"
          />
        </div>
      </div>
      <Button onClick={enviar} disabled={remanejar.isPending} data-cooperativa={cooperativaId}>
        <ArrowRightLeft className="mr-1.5 h-4 w-4" />
        Remanejar verba
      </Button>
    </div>
  );
}

function LinhaRemanejamento({ item, pas }: { item: RemanejamentoVerba; pas: PaDaCooperativa[] }) {
  const nomePa = (id: string) => {
    const pa = pas.find((candidato) => candidato.id === id);
    return pa ? `${pa.nome} (${pa.codigo})` : id.slice(0, 8);
  };
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b py-2 last:border-b-0">
      <div className="min-w-0">
        <p className="text-sm font-medium">
          {nomePa(item.origem_pa_id)} → {nomePa(item.destino_pa_id)}
        </p>
        <p className="text-xs text-muted-foreground">
          {String(item.mes).padStart(2, '0')}/{item.ano} · {item.motivo}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <span className="text-sm font-semibold">{formatarMoeda(item.valor)}</span>
        <Badge variant="outline">
          {new Date(item.created_at).toLocaleDateString('pt-BR')}
        </Badge>
      </div>
    </div>
  );
}

function HistoricoRemanejamentos({ cooperativaId, pas }: { cooperativaId: string; pas: PaDaCooperativa[] }) {
  const { data: historico = [], isLoading, error } = useRemanejamentosDaCooperativa(cooperativaId);
  const conteudo = useMemo(() => {
    if (error) {
      return (
        <p role="alert" className="text-sm text-destructive">
          Não foi possível carregar o histórico: {error.message}
        </p>
      );
    }
    if (isLoading) return <p className="text-sm text-muted-foreground">Carregando histórico…</p>;
    if (historico.length === 0) {
      return <p className="text-sm text-muted-foreground">Nenhum remanejamento registrado nesta cooperativa.</p>;
    }
    return historico.map((item) => <LinhaRemanejamento key={item.id} item={item} pas={pas} />);
  }, [error, historico, isLoading, pas]);
  return <div>{conteudo}</div>;
}

function renderAvisosDePostos({
  erro,
  carregando,
  total,
  selecionada,
}: {
  erro: Error | null;
  carregando: boolean;
  total: number;
  selecionada: string | null;
}) {
  if (erro) {
    return (
      <p role="alert" className="text-sm text-destructive">
        Não foi possível carregar os postos: {erro.message}
      </p>
    );
  }
  if (!selecionada || carregando || total >= 2) return null;
  return (
    <p className="text-sm text-muted-foreground">
      Esta cooperativa precisa de ao menos dois postos ativos para remanejar verba.
    </p>
  );
}

export default function AdminRemanejamentoVerbaPage() {
  const [cooperativaId, setCooperativaId] = useState('');
  const { data: cooperativas = [] } = useCooperativas();
  const selecionada = cooperativaId || cooperativas[0]?.id || null;
  const { data: pas = [], isLoading: carregandoPas, error: erroPas } = usePasDaCooperativa(selecionada);

  const avisos = renderAvisosDePostos({ erro: erroPas, carregando: carregandoPas, total: pas.length, selecionada });
  const formulario = selecionada && pas.length >= 2
    ? <FormularioRemanejamento pas={pas} cooperativaId={selecionada} />
    : null;

  return (
    <div className="container mx-auto max-w-5xl space-y-6 py-6">
      <PageSEO
        title="Remanejamento de verba"
        description="Transferir verba entre postos de atendimento da mesma cooperativa"
      />
      <Card>
        <CardHeader>
          <CardTitle>Remanejamento de verba entre PAs</CardTitle>
          <CardDescription>
            Move saldo livre de um posto para outro da mesma cooperativa, com trilha de quem autorizou.
            A verba já reservada por pedidos não pode ser transferida.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="max-w-sm space-y-1.5">
            <Label>Cooperativa</Label>
            <Select value={selecionada ?? undefined} onValueChange={setCooperativaId}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione a cooperativa" />
              </SelectTrigger>
              <SelectContent>
                {cooperativas.map((cooperativa) => (
                  <SelectItem key={cooperativa.id} value={cooperativa.id}>
                    {cooperativa.nome} ({cooperativa.codigo})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {avisos}

          {formulario}

          {selecionada ? <HistoricoRemanejamentos cooperativaId={selecionada} pas={pas} /> : null}
        </CardContent>
      </Card>
    </div>
  );
}
