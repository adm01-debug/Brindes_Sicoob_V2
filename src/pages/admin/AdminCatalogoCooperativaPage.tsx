/**
 * SIC-030 — catálogo, curadoria e preço contratado por cooperativa.
 *
 * Lista só as exceções (produto bloqueado ou com preço negociado). Produto sem
 * linha aqui continua na vitrine com o preço de tabela do catálogo.
 */
import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PageSEO } from '@/components/seo/PageSEO';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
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
  useCuradoriaCooperativa,
  useRemoverCuradoria,
  useSalvarCuradoria,
  type CuradoriaProduto,
} from '@/hooks/sicoob/useCatalogoCooperativa';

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

function paraNumeroOuNulo(valor: string): number | null {
  const limpo = valor.trim().replace(',', '.');
  if (!limpo) return null;
  const numero = Number(limpo);
  return Number.isFinite(numero) && numero >= 0 ? numero : null;
}

function FormularioCuradoria({ cooperativaId }: { cooperativaId: string }) {
  const [produtoId, setProdutoId] = useState('');
  const [produtoNome, setProdutoNome] = useState('');
  const [preco, setPreco] = useState('');
  const [habilitado, setHabilitado] = useState(true);
  const salvar = useSalvarCuradoria();

  const submeter = () => {
    if (!produtoId.trim()) {
      toast.error('Informe o código do produto no catálogo.');
      return;
    }
    const precoContratado = preco.trim() ? paraNumeroOuNulo(preco) : null;
    if (preco.trim() && precoContratado === null) {
      toast.error('Preço contratado inválido.');
      return;
    }
    salvar.mutate(
      {
        cooperativaId,
        produtoId: produtoId.trim(),
        produtoNome: produtoNome.trim() || null,
        precoContratado,
        habilitado,
        quantidadeMinima: null,
      },
      {
        onSuccess: () => {
          toast.success('Curadoria salva.');
          setProdutoId('');
          setProdutoNome('');
          setPreco('');
          setHabilitado(true);
        },
        onError: (erro) => toast.error(erro instanceof Error ? erro.message : 'Falha ao salvar.'),
      },
    );
  };

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <div className="space-y-1.5">
        <Label htmlFor="curadoria-produto">Código do produto</Label>
        <Input
          id="curadoria-produto"
          value={produtoId}
          onChange={(evento) => setProdutoId(evento.target.value)}
          placeholder="SKU/código do catálogo"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="curadoria-nome">Nome (opcional)</Label>
        <Input
          id="curadoria-nome"
          value={produtoNome}
          onChange={(evento) => setProdutoNome(evento.target.value)}
          placeholder="Para reconhecer na lista"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="curadoria-preco">Preço contratado (R$)</Label>
        <Input
          id="curadoria-preco"
          value={preco}
          onChange={(evento) => setPreco(evento.target.value)}
          placeholder="Vazio = preço de tabela"
          inputMode="decimal"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="curadoria-habilitado">Liberado na vitrine</Label>
        <div className="flex h-10 items-center gap-2">
          <Switch id="curadoria-habilitado" checked={habilitado} onCheckedChange={setHabilitado} />
          <span className="text-sm text-muted-foreground">{habilitado ? 'Sim' : 'Bloqueado'}</span>
        </div>
      </div>
      <div className="flex items-end">
        <Button className="w-full" onClick={submeter} disabled={salvar.isPending}>
          <Plus className="mr-1.5 h-4 w-4" />
          Adicionar
        </Button>
      </div>
    </div>
  );
}

function LinhaCuradoria({ linha }: { linha: CuradoriaProduto }) {
  const remover = useRemoverCuradoria();
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b py-2 last:border-b-0">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{linha.produto_nome || linha.produto_id}</p>
        <p className="font-mono text-xs text-muted-foreground">{linha.produto_id}</p>
      </div>
      <div className="flex items-center gap-3">
        <span className="text-sm">
          {linha.preco_contratado === null
            ? 'Preço de tabela'
            : `R$ ${linha.preco_contratado.toFixed(2).replace('.', ',')}`}
        </span>
        <Badge variant={linha.habilitado ? 'secondary' : 'destructive'}>
          {linha.habilitado ? 'Liberado' : 'Bloqueado'}
        </Badge>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Remover curadoria de ${linha.produto_nome || linha.produto_id}`}
          onClick={() =>
            remover.mutate(
              { id: linha.id, cooperativaId: linha.cooperativa_id },
              {
                onSuccess: () => toast.success('Curadoria removida — volta ao preço de tabela.'),
                onError: () => toast.error('Falha ao remover.'),
              },
            )
          }
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

function ListaCuradoria({
  curadoria,
  carregando,
  erro,
}: {
  curadoria: CuradoriaProduto[];
  carregando: boolean;
  erro: Error | null;
}) {
  if (erro) {
    return (
      <p role="alert" className="text-sm text-destructive">
        Não foi possível carregar a curadoria: {erro.message}
      </p>
    );
  }
  if (carregando) return <p className="text-sm text-muted-foreground">Carregando curadoria…</p>;
  if (curadoria.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Nenhuma exceção cadastrada — esta cooperativa vê o catálogo com os preços de tabela.
      </p>
    );
  }
  const bloqueados = curadoria.filter((linha) => !linha.habilitado).length;
  return (
    <div>
      <p className="mb-2 text-xs text-muted-foreground">
        {curadoria.length} item(ns) com exceção · {bloqueados} bloqueado(s)
      </p>
      {curadoria.map((linha) => (
        <LinhaCuradoria key={linha.id} linha={linha} />
      ))}
    </div>
  );
}

export default function AdminCatalogoCooperativaPage() {
  const [cooperativaId, setCooperativaId] = useState<string>('');
  const { data: cooperativas = [], isLoading: carregandoCooperativas } = useCooperativas();
  const selecionada = cooperativaId || cooperativas[0]?.id || null;
  const { data: curadoria = [], isLoading, error } = useCuradoriaCooperativa(selecionada);

  return (
    <div className="container mx-auto max-w-5xl space-y-6 py-6">
      <PageSEO
        title="Catálogo por cooperativa"
        description="Curadoria e preço contratado por cooperativa"
      />
      <Card>
        <CardHeader>
          <CardTitle>Catálogo e preço por cooperativa</CardTitle>
          <CardDescription>
            Sem linha aqui, o produto aparece com o preço de tabela do catálogo. Bloquear remove o item
            da vitrine daquela cooperativa.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="max-w-sm space-y-1.5">
            <Label>Cooperativa</Label>
            <Select
              value={selecionada ?? undefined}
              onValueChange={setCooperativaId}
              disabled={carregandoCooperativas}
            >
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

          {selecionada ? <FormularioCuradoria cooperativaId={selecionada} /> : null}

          <ListaCuradoria curadoria={curadoria} carregando={isLoading} erro={error} />
        </CardContent>
      </Card>
    </div>
  );
}
