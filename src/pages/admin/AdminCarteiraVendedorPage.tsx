/**
 * SIC-014 — carteira formal do vendedor.
 *
 * O gestor da cooperativa atribui PAs a um vendedor; o vendedor passa a ver os
 * pedidos desses PAs mesmo os que ele não criou (RLS `sic014_actor_is_carteira_of`).
 */
import { useMemo, useState } from 'react';
import { Briefcase, Trash2, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { useQuery } from '@tanstack/react-query';
import { PageSEO } from '@/components/seo/PageSEO';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import {
  useAtribuirCarteira,
  useCarteiraDaCooperativa,
  useRemoverCarteira,
  type VinculoCarteira,
} from '@/hooks/sicoob/useCarteiraVendedor';

interface Cooperativa { id: string; nome: string; codigo: string | null }
interface Posto { id: string; nome: string; codigo: string | null }
interface Vendedor { user_id: string; full_name: string | null; email: string | null }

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
      return (data ?? []) as Cooperativa[];
    },
  });
}

function usePostos(cooperativaId: string | null) {
  return useQuery({
    queryKey: ['sic014', 'postos', cooperativaId],
    enabled: Boolean(cooperativaId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('postos_atendimento')
        .select('id, nome, codigo')
        .eq('cooperativa_id', cooperativaId as string)
        .eq('is_active', true)
        .order('nome');
      if (error) throw new Error(error.message);
      return (data ?? []) as Posto[];
    },
  });
}

function useVendedoresDaCooperativa(cooperativaId: string | null) {
  return useQuery({
    queryKey: ['sic014', 'vendedores', cooperativaId],
    enabled: Boolean(cooperativaId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('user_id, full_name, email')
        .eq('cooperativa_id', cooperativaId as string)
        .eq('is_active', true)
        .order('full_name');
      if (error) throw new Error(error.message);
      return (data ?? []) as Vendedor[];
    },
  });
}

function SeletorCooperativa({ valor, aoTrocar, cooperativas }: {
  valor: string;
  aoTrocar: (id: string) => void;
  cooperativas: Cooperativa[];
}) {
  return (
    <div className="max-w-sm space-y-2">
      <Label htmlFor="sic014-cooperativa">Cooperativa</Label>
      <Select value={valor} onValueChange={aoTrocar}>
        <SelectTrigger id="sic014-cooperativa">
          <SelectValue placeholder="Selecione a cooperativa" />
        </SelectTrigger>
        <SelectContent>
          {cooperativas.map((cooperativa) => (
            <SelectItem key={cooperativa.id} value={cooperativa.id}>
              {cooperativa.codigo ? `${cooperativa.codigo} — ${cooperativa.nome}` : cooperativa.nome}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function FormularioVinculo({ cooperativaId }: { cooperativaId: string }) {
  const [vendedorId, setVendedorId] = useState('');
  const [paId, setPaId] = useState('');
  const { data: postos = [] } = usePostos(cooperativaId);
  const { data: vendedores = [] } = useVendedoresDaCooperativa(cooperativaId);
  const atribuir = useAtribuirCarteira(cooperativaId);

  const submeter = async () => {
    if (!vendedorId || !paId) {
      toast.error('Selecione o vendedor e o posto de atendimento.');
      return;
    }
    try {
      await atribuir.mutateAsync({ vendedorId, paId });
      toast.success('Posto atribuído à carteira.');
      setPaId('');
    } catch (erro) {
      toast.error(erro instanceof Error ? erro.message : 'Falha ao atribuir o posto.');
    }
  };

  if (vendedores.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Nenhum usuário ativo nesta cooperativa para receber carteira.
      </p>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <div className="space-y-2">
        <Label htmlFor="sic014-vendedor">Usuário</Label>
        <Select value={vendedorId} onValueChange={setVendedorId}>
          <SelectTrigger id="sic014-vendedor">
            <SelectValue placeholder="Selecione o usuário" />
          </SelectTrigger>
          <SelectContent>
            {vendedores.map((vendedor) => (
              <SelectItem key={vendedor.user_id} value={vendedor.user_id}>
                {vendedor.full_name || vendedor.email || vendedor.user_id.slice(0, 8)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="sic014-pa">Posto de atendimento</Label>
        <Select value={paId} onValueChange={setPaId}>
          <SelectTrigger id="sic014-pa">
            <SelectValue placeholder="Selecione o posto" />
          </SelectTrigger>
          <SelectContent>
            {postos.map((posto) => (
              <SelectItem key={posto.id} value={posto.id}>
                {posto.codigo ? `${posto.codigo} — ${posto.nome}` : posto.nome}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex items-end">
        <Button onClick={submeter} disabled={atribuir.isPending} className="w-full gap-2">
          <UserPlus className="h-4 w-4" /> Atribuir
        </Button>
      </div>
    </div>
  );
}

function ListaCarteira({ cooperativaId, vinculos }: { cooperativaId: string; vinculos: VinculoCarteira[] }) {
  const remover = useRemoverCarteira(cooperativaId);
  const porVendedor = useMemo(() => {
    const mapa = new Map<string, { nome: string; postos: VinculoCarteira[] }>();
    for (const vinculo of vinculos) {
      const chave = vinculo.vendedor_user_id;
      const atual = mapa.get(chave) ?? {
        nome: vinculo.vendedor?.full_name || vinculo.vendedor?.email || chave.slice(0, 8),
        postos: [],
      };
      atual.postos.push(vinculo);
      mapa.set(chave, atual);
    }
    return Array.from(mapa.entries());
  }, [vinculos]);

  if (porVendedor.length === 0) {
    return <p className="text-sm text-muted-foreground">Nenhum posto atribuído nesta cooperativa.</p>;
  }

  return (
    <ul className="space-y-4">
      {porVendedor.map(([vendedorId, dados]) => (
        <li key={vendedorId} className="rounded-lg border border-border p-4">
          <p className="font-medium">{dados.nome}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {dados.postos.map((vinculo) => (
              <Badge key={vinculo.id} variant="secondary" className="gap-2">
                {vinculo.pa?.codigo ? `${vinculo.pa.codigo} — ` : ''}{vinculo.pa?.nome || 'PA'}
                <button
                  type="button"
                  aria-label="Remover posto da carteira"
                  className="text-muted-foreground hover:text-destructive"
                  onClick={async () => {
                    try {
                      await remover.mutateAsync({ vendedorId, paId: vinculo.pa_id });
                      toast.success('Posto removido da carteira.');
                    } catch (erro) {
                      toast.error(erro instanceof Error ? erro.message : 'Falha ao remover o posto.');
                    }
                  }}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </Badge>
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function AdminCarteiraVendedorPage() {
  const { data: cooperativas = [] } = useCooperativas();
  const [cooperativaId, setCooperativaId] = useState('');
  const { data: vinculos = [], isLoading, error } = useCarteiraDaCooperativa(cooperativaId || null);

  return (
    <>
      <PageSEO title="Carteira do vendedor" description="Atribuição de postos de atendimento aos vendedores da cooperativa." />
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Carteira do vendedor</h1>
          <p className="text-muted-foreground">
            O vendedor enxerga os pedidos dos postos atribuídos, inclusive os que ele não abriu.
          </p>
        </div>

        <SeletorCooperativa valor={cooperativaId} aoTrocar={setCooperativaId} cooperativas={cooperativas} />

        {cooperativaId && (
          <>
            <Card>
              <CardHeader>
                <CardTitle>Atribuir posto</CardTitle>
                <CardDescription>Só PAs da própria cooperativa são aceitos.</CardDescription>
              </CardHeader>
              <CardContent>
                <FormularioVinculo cooperativaId={cooperativaId} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Briefcase className="h-5 w-5" /> Carteira atual
                </CardTitle>
              </CardHeader>
              <CardContent>
                {isLoading && <p className="text-sm text-muted-foreground">Carregando carteira…</p>}
                {error && (
                  <p className="text-sm text-destructive">
                    {error instanceof Error ? error.message : 'Falha ao carregar a carteira.'}
                  </p>
                )}
                {!isLoading && !error && <ListaCarteira cooperativaId={cooperativaId} vinculos={vinculos} />}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </>
  );
}
