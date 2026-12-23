import { useState } from 'react';
import { LifeBuoy, Send } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/contexts/AuthContext';
import { useSupportTickets } from '@/hooks/useSupportTickets';
import type { SupportCategoria, SupportStatus } from '@/services/supportTicketsService';

const CATEGORIAS: { value: SupportCategoria; label: string }[] = [
  { value: 'quantidade', label: 'Quantidade e minimo do produto' },
  { value: 'arte', label: 'Arte e personalizacao' },
  { value: 'verba', label: 'Verba e orcamento' },
  { value: 'entrega', label: 'Prazo e entrega' },
  { value: 'orcamento', label: 'Orcamento e proposta' },
  { value: 'acesso', label: 'Acesso e permissoes' },
  { value: 'outro', label: 'Outro assunto' },
];

const STATUS_LABEL: Record<SupportStatus, string> = {
  aberto: 'Aguardando atendimento',
  em_atendimento: 'Em atendimento',
  aguardando_cooperado: 'Aguardando voce',
  resolvido: 'Resolvido',
  cancelado: 'Cancelado',
};

function StatusBadge({ status }: { status: SupportStatus }) {
  const tone =
    status === 'resolvido'
      ? 'bg-success/10 text-success border-success/30'
      : status === 'aguardando_cooperado'
        ? 'bg-warning/10 text-warning border-warning/30'
        : 'bg-primary/10 text-primary border-primary/30';
  return (
    <Badge variant="outline" className={tone}>
      {STATUS_LABEL[status]}
    </Badge>
  );
}

function formatarData(iso: string) {
  return new Date(iso).toLocaleString('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Sao_Paulo',
  });
}

/** PLB-49: canal de suporte com protocolo, dentro da Central de Ajuda. */
export function SupportTicketPanel() {
  const { user } = useAuth();
  const { list, open } = useSupportTickets();
  const [assunto, setAssunto] = useState('');
  const [categoria, setCategoria] = useState<SupportCategoria>('outro');
  const [descricao, setDescricao] = useState('');
  const [referencia, setReferencia] = useState('');
  const [aberto, setAberto] = useState(false);

  if (!user) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <LifeBuoy className="h-5 w-5 text-primary" /> Abrir chamado de suporte
          </CardTitle>
          <CardDescription>
            Entre no portal para abrir um chamado e receber um numero de protocolo.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const podeEnviar =
    assunto.trim().length >= 5 && descricao.trim().length >= 10 && !open.isPending;

  function enviar() {
    if (!podeEnviar) return;
    open.mutate(
      {
        assunto: assunto.trim(),
        categoria,
        descricao: descricao.trim(),
        pagina: typeof window !== 'undefined' ? window.location.pathname : null,
        referencia: referencia.trim() || null,
      },
      {
        onSuccess: () => {
          setAssunto('');
          setDescricao('');
          setReferencia('');
          setAberto(false);
        },
      },
    );
  }

  const tickets = list.data ?? [];

  return (
    <Card id="abrir-chamado">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <LifeBuoy className="h-5 w-5 text-primary" /> Chamados de suporte
        </CardTitle>
        <CardDescription>
          Todo chamado recebe um protocolo e fica registrado no portal — sem depender de mensagem
          avulsa para outra pessoa.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {list.isLoading && <p className="text-sm text-muted-foreground">Carregando chamados…</p>}
        {list.isError && (
          <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm">
            Nao foi possivel carregar seus chamados. Recarregue a pagina.
          </p>
        )}

        {tickets.length > 0 && (
          <ul className="space-y-2" data-testid="support-ticket-list">
            {tickets.map((ticket) => (
              <li
                key={ticket.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="font-medium">{ticket.assunto}</p>
                  <p className="text-xs text-muted-foreground">
                    <span className="font-mono">{ticket.protocol ?? '—'}</span> · aberto em{' '}
                    {formatarData(ticket.created_at)}
                  </p>
                </div>
                <StatusBadge status={ticket.status} />
              </li>
            ))}
          </ul>
        )}

        {tickets.length === 0 && !list.isLoading && !list.isError && !aberto && (
          <p className="text-sm text-muted-foreground">
            Voce ainda nao abriu chamados. Se algo travar, abra um abaixo e guarde o protocolo.
          </p>
        )}

        {!aberto ? (
          <Button variant="outline" onClick={() => setAberto(true)}>
            Abrir chamado
          </Button>
        ) : (
          <div className="space-y-3 rounded-lg border p-3">
            <div className="space-y-1">
              <Label htmlFor="support-assunto">Assunto</Label>
              <Input
                id="support-assunto"
                value={assunto}
                maxLength={160}
                placeholder="Ex.: duvida sobre quantidade minima do produto"
                onChange={(event) => setAssunto(event.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="support-categoria">Assunto principal</Label>
              <Select value={categoria} onValueChange={(value) => setCategoria(value as SupportCategoria)}>
                <SelectTrigger id="support-categoria">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIAS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="support-descricao">O que aconteceu</Label>
              <Textarea
                id="support-descricao"
                value={descricao}
                maxLength={4000}
                rows={5}
                placeholder="Descreva o que voce tentou fazer, o que apareceu na tela e o horario aproximado."
                onChange={(event) => setDescricao(event.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Nunca inclua senha, token ou codigo de autenticacao.
              </p>
            </div>
            <div className="space-y-1">
              <Label htmlFor="support-referencia">Orcamento ou pedido (opcional)</Label>
              <Input
                id="support-referencia"
                value={referencia}
                maxLength={80}
                placeholder="Ex.: ORC-2026-0184"
                onChange={(event) => setReferencia(event.target.value)}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={enviar} disabled={!podeEnviar}>
                <Send className="mr-2 h-4 w-4" />
                {open.isPending ? 'Enviando…' : 'Abrir chamado'}
              </Button>
              <Button variant="ghost" onClick={() => setAberto(false)}>
                Cancelar
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}