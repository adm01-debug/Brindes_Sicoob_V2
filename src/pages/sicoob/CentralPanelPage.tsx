import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { MfaGate } from '@/components/layout/MfaGate';
import { PageSEO } from '@/components/seo/PageSEO';
import {
  useCentralMembers,
  useCentralPanel,
  useCentrais,
  useGrantCentralMember,
  useRevokeCentralMember,
} from '@/hooks/sicoob/useCentral';
import { CENTRAL_SCOPE_LABEL, summarizeCentralPanel, type Central, type CentralScope } from '@/services/sicoobCentralService';
import { supabase } from '@/integrations/supabase/client';

function moeda(valor: number): string {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatarData(iso: string | null): string {
  if (!iso) return '—';
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return iso;
  return data.toLocaleDateString('pt-BR');
}

function PanelRows({ centralId }: { centralId: string }) {
  const painel = useCentralPanel(centralId);
  const resumo = summarizeCentralPanel(painel.data ?? []);

  if (painel.isLoading) return <Skeleton className="h-32 w-full" />;
  if (painel.isError) {
    return (
      <p role="alert" className="text-sm text-destructive">
        Não foi possível carregar a visão consolidada.{' '}
        <button type="button" className="underline" onClick={() => void painel.refetch()}>Tentar de novo</button>
      </p>
    );
  }
  if ((painel.data ?? []).length === 0) {
    return <p className="text-sm text-muted-foreground">Esta Central não tem Singular vinculada.</p>;
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-4">
        <div><p className="text-xs text-muted-foreground">Singulares</p><p className="text-lg font-semibold tabular-nums">{resumo.singulares}</p></div>
        <div><p className="text-xs text-muted-foreground">Pedidos</p><p className="text-lg font-semibold tabular-nums">{resumo.pedidos}</p></div>
        <div><p className="text-xs text-muted-foreground">Valor total</p><p className="text-lg font-semibold tabular-nums">{moeda(resumo.valorTotal)}</p></div>
        <div><p className="text-xs text-muted-foreground">Valor aprovado</p><p className="text-lg font-semibold tabular-nums">{moeda(resumo.valorAprovado)}</p></div>
      </div>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-muted-foreground">
            <th className="py-1">Singular</th>
            <th className="py-1 text-right">Pedidos</th>
            <th className="py-1 text-right">Total</th>
            <th className="py-1 text-right">Aprovado</th>
            <th className="py-1 text-right">Último pedido</th>
          </tr>
        </thead>
        <tbody>
          {(painel.data ?? []).map((row) => (
            <tr key={row.cooperativa_id} className="border-t">
              <td className="py-1">{row.cooperativa_nome}</td>
              <td className="py-1 text-right tabular-nums">{row.pedidos}</td>
              <td className="py-1 text-right tabular-nums">{moeda(Number(row.valor_total ?? 0))}</td>
              <td className="py-1 text-right tabular-nums">{moeda(Number(row.valor_aprovado ?? 0))}</td>
              <td className="py-1 text-right tabular-nums">{formatarData(row.ultimo_pedido_em)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MembersPanel({ centralId }: { centralId: string }) {
  const membros = useCentralMembers(centralId);
  const conceder = useGrantCentralMember(centralId);
  const revogar = useRevokeCentralMember(centralId);
  const [email, setEmail] = useState('');
  const [escopo, setEscopo] = useState<CentralScope>('leitura');
  const [erroEmail, setErroEmail] = useState<string | null>(null);

  const adicionar = async () => {
    const alvo = email.trim();
    if (!alvo) return;
    const { data, error } = await supabase
      .from('profiles')
      .select('user_id')
      .eq('email', alvo)
      .maybeSingle();
    if (error || !data) {
      setErroEmail('Nenhuma pessoa cadastrada com este e-mail.');
      return;
    }
    setErroEmail(null);
    conceder.mutate({ userId: (data as { user_id: string }).user_id, escopo });
    setEmail('');
  };

  if (membros.isLoading) return <Skeleton className="h-20 w-full" />;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-2">
        <label className="space-y-1 text-xs">
          <span className="text-muted-foreground">E-mail da pessoa</span>
          <input
            className="h-9 rounded-md border px-2 text-sm"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-label="E-mail da pessoa que recebe acesso à Central"
          />
        </label>
        <label className="space-y-1 text-xs">
          <span className="text-muted-foreground">Escopo</span>
          <select
            className="h-9 rounded-md border px-2 text-sm"
            value={escopo}
            onChange={(event) => setEscopo(event.target.value as CentralScope)}
            aria-label="Escopo do acesso"
          >
            <option value="leitura">Leitura</option>
            <option value="gestao">Gestão</option>
          </select>
        </label>
        <button
          type="button"
          className="h-9 rounded-md border px-3 text-sm"
          onClick={() => void adicionar()}
          disabled={conceder.isPending || !email.trim()}
        >
          {conceder.isPending ? 'Concedendo…' : 'Conceder acesso'}
        </button>
      </div>

      {erroEmail && <p role="alert" className="text-sm text-destructive">{erroEmail}</p>}

      {membros.isError && (
        <p role="alert" className="text-sm text-destructive">Não foi possível listar os acessos.</p>
      )}
      {!membros.isError && (membros.data ?? []).length === 0 && (
        <p className="text-sm text-muted-foreground">Nenhuma pessoa com acesso a esta Central.</p>
      )}
      <ul className="divide-y">
        {(membros.data ?? []).map((membro) => (
          <li key={membro.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
            <span className="font-mono text-xs">{membro.user_id.slice(0, 8)}…</span>
            <Badge variant={membro.escopo === 'gestao' ? 'secondary' : 'outline'}>
              {CENTRAL_SCOPE_LABEL[membro.escopo]}
            </Badge>
            <span className="text-xs text-muted-foreground">desde {formatarData(membro.granted_at)}</span>
            <button
              type="button"
              className="ml-auto text-xs underline text-destructive"
              onClick={() => revogar.mutate(membro.id)}
              disabled={revogar.isPending}
            >
              Revogar
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}


interface ListaDeCentraisProps {
  carregando: boolean;
  erro: boolean;
  lista: Central[];
  ativaId: string | null;
  onSelecionar: (id: string) => void;
}

function ListaDeCentrais({ carregando, erro, lista, ativaId, onSelecionar }: ListaDeCentraisProps) {
  if (carregando) return <Skeleton className="h-10 w-full" />;
  if (erro) {
    return <p role="alert" className="text-sm text-destructive">Não foi possível carregar as Centrais.</p>;
  }
  if (lista.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Você não tem vínculo com nenhuma Central. Peça o acesso ao administrador da Promo.
      </p>
    );
  }
  return (
    <div className="flex flex-wrap gap-2">
      {lista.map((central) => (
        <button
          key={central.id}
          type="button"
          onClick={() => onSelecionar(central.id)}
          className={`rounded-md border px-3 py-1 text-sm ${central.id === ativaId ? 'bg-primary text-primary-foreground' : ''}`}
        >
          {central.name}
        </button>
      ))}
    </div>
  );
}

/**
 * SIC-002: a Central acompanha as compras das suas Singulares sem depender de admin da Promo.
 * A visão é consolidada por Singular — nunca desce a PA nem a pessoa.
 */
export default function CentralPanelPage() {
  const centrais = useCentrais();
  const lista = centrais.data ?? [];
  const [selecionada, setSelecionada] = useState<string | null>(null);
  const centralId = selecionada ?? lista[0]?.id ?? null;

  return (
    <div className="container mx-auto space-y-6 py-6">
      <PageSEO
        title="Painel da Central"
        description="Visão consolidada das compras das Singulares vinculadas à sua Central."
        path="/central/painel"
        noIndex
      />
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Painel da Central</h1>
        <p className="text-muted-foreground">
          Compras consolidadas por Singular das Centrais às quais você tem acesso. Nenhum dado por
          Posto de Atendimento ou por pessoa aparece aqui.
        </p>
      </div>

      <MfaGate>
        <ListaDeCentrais
          carregando={centrais.isLoading}
          erro={centrais.isError}
          lista={lista}
          ativaId={centralId}
          onSelecionar={setSelecionada}
        />

        {lista.length > 0 && (
          <>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">Consolidado</CardTitle></CardHeader>
              <CardContent>{centralId && <PanelRows centralId={centralId} />}</CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">Quem acessa esta Central</CardTitle></CardHeader>
              <CardContent>{centralId && <MembersPanel centralId={centralId} />}</CardContent>
            </Card>
          </>
        )}
      </MfaGate>
    </div>
  );
}
