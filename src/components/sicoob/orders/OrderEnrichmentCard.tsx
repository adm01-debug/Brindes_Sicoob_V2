import { useState } from 'react';
import { Bot, CheckCircle2, ClipboardPaste, History, Info } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import {
  useApplyOrderEnrichment,
  useOrderEnrichment,
  useOrderEnrichmentHistory,
} from '@/hooks/sicoob/useOrderEnrichment';
import {
  CAMPOS_DO_COMPLEMENTO,
  chavesDesconhecidas,
  complementoVisivel,
} from '@/lib/sicoob/orderEnrichment';

interface Props {
  orderId: string;
  canManage: boolean;
}

function LinhasDoComplemento({ enrichment }: { enrichment: Record<string, unknown> }) {
  const linhas = complementoVisivel(enrichment);
  const extras = chavesDesconhecidas(enrichment);

  if (linhas.length === 0 && extras.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        Nenhuma automação devolveu dados para este pedido ainda.
      </p>
    );
  }

  return (
    <dl className="grid gap-2 sm:grid-cols-2">
      {linhas.map((linha) => (
        <div key={linha.chave} className="rounded-md border p-2">
          <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">{linha.rotulo}</dt>
          <dd className="text-sm font-medium break-words">{linha.valor}</dd>
        </div>
      ))}
      {extras.map((chave) => (
        <div key={chave} className="rounded-md border border-dashed p-2">
          <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">{chave}</dt>
          <dd className="text-sm font-medium break-words">{String(enrichment[chave])}</dd>
        </div>
      ))}
    </dl>
  );
}

function FormularioDoRetorno({ orderId }: { orderId: string }) {
  const [texto, setTexto] = useState('');
  const [origem, setOrigem] = useState('painel');
  const aplicar = useApplyOrderEnrichment(orderId);

  const enviar = () => {
    let bruto: unknown;
    try {
      bruto = JSON.parse(texto);
    } catch {
      setTexto(texto);
      return;
    }
    aplicar.mutate({ complemento: bruto, origem });
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline" className="font-mono text-[10px]">JSON devolvido pelo workflow</Badge>
        <input
          aria-label="Origem do complemento"
          className="h-7 rounded-md border bg-background px-2 text-xs"
          value={origem}
          onChange={(event) => setOrigem(event.target.value)}
          placeholder="origem (ex.: n8n)"
        />
      </div>
      <Textarea
        aria-label="Complemento em JSON"
        rows={3}
        className="font-mono text-xs"
        placeholder={'{"prazo_confirmado": "2027-01-10", "codigo_fornecedor": "FOR-991"}'}
        value={texto}
        onChange={(event) => setTexto(event.target.value)}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          onClick={enviar}
          disabled={aplicar.isPending || texto.trim() === ''}
        >
          <ClipboardPaste className="mr-1 h-3 w-3" />
          {aplicar.isPending ? 'Registrando…' : 'Registrar retorno'}
        </Button>
        {texto.trim() !== '' && !texto.trim().startsWith('{') && (
          <span className="text-xs text-destructive">O complemento precisa ser um objeto JSON.</span>
        )}
      </div>
    </div>
  );
}

function HistoricoDoComplemento({ orderId }: { orderId: string }) {
  const { data, isLoading } = useOrderEnrichmentHistory(orderId, 5);

  if (isLoading) return <p className="text-xs text-muted-foreground">Carregando histórico…</p>;
  if (!data || data.length === 0) return null;

  return (
    <ol className="space-y-1">
      {data.map((item) => (
        <li key={item.id} className="flex flex-wrap items-center gap-2 text-xs">
          <History className="h-3 w-3 text-muted-foreground" />
          <span className="font-mono">{new Date(item.received_at).toLocaleString('pt-BR')}</span>
          <Badge variant="secondary" className="text-[10px]">{item.source}</Badge>
          <span className="text-muted-foreground">
            {item.campos_alterados.length > 0
              ? `alterou ${item.campos_alterados.join(', ')}`
              : 'reenviou os mesmos valores'}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function OrderEnrichmentCard({ orderId, canManage }: Props) {
  const { data, isLoading } = useOrderEnrichment(orderId);
  const enrichment = data?.enrichment ?? {};

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-muted-foreground">
          <Bot className="h-4 w-4" />
          Complemento automático
        </CardTitle>
        <CardDescription>
          Dados que a automação externa devolveu para este pedido. Valor, status e itens
          não mudam por aqui.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <p className="text-xs text-muted-foreground">Carregando complemento…</p>
        ) : (
          <LinhasDoComplemento enrichment={enrichment} />
        )}

        {data?.enrichedAt && (
          <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <CheckCircle2 className="h-3 w-3" />
            Atualizado em {new Date(data.enrichedAt).toLocaleString('pt-BR')}
          </p>
        )}

        <HistoricoDoComplemento orderId={orderId} />

        {canManage && <FormularioDoRetorno key={orderId} orderId={orderId} />}

        <details className="rounded-md border bg-muted/30 p-2 text-xs">
          <summary className="flex cursor-pointer items-center gap-1 font-medium">
            <Info className="h-3 w-3" />
            Campos que a automação pode devolver
          </summary>
          <ul className="mt-2 space-y-1">
            {CAMPOS_DO_COMPLEMENTO.map((campo) => (
              <li key={campo.chave}>
                <code className="font-mono">{campo.chave}</code>
                {' — '}
                {campo.descricao}
              </li>
            ))}
          </ul>
        </details>
      </CardContent>
    </Card>
  );
}
