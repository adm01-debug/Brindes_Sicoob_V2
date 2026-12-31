import { useMemo, useState, type Dispatch, type SetStateAction } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { PageSEO } from '@/components/seo/PageSEO';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Plus, Pencil, Trash2, Megaphone, Link2, Unlink, PackageCheck } from 'lucide-react';
import { toast } from 'sonner';
import { askConfirm } from '@/stores/useConfirmDialogStore';
import { CampaignClosingCard } from '@/components/sicoob/campaigns/CampaignClosingCard';
import { useAuth } from '@/contexts/AuthContext';
import {
  campaignService,
  type CampaignQuoteLink,
  type CampaignStatus,
  type SicoobCampaign,
} from '@/services/sicoob/campaignService';
import { costCenterService, type CostCenter } from '@/services/sicoob/costCenterService';
import {
  calcularCronogramaDaCampanha,
  calcularViabilidadeCampanha,
  rotuloMarco,
  rotuloViabilidade,
} from '@/lib/sicoob/campaignTimeline';

const getErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : 'Erro desconhecido';

interface CooperativaOption {
  id: string;
  nome: string;
}

interface CampaignFormState {
  nome: string;
  objetivo: string;
  publicoAlvo: string;
  dataEvento: string;
  dataLimiteRecebimento: string;
  verbaTotal: string;
  prazoPreparoDias: string;
  costCenterId: string;
  status: CampaignStatus;
  cooperativaEscolhida: string;
}

const ESTADO_INICIAL: CampaignFormState = {
  nome: '',
  objetivo: '',
  publicoAlvo: '',
  dataEvento: '',
  dataLimiteRecebimento: '',
  verbaTotal: '0',
  prazoPreparoDias: '',
  costCenterId: '',
  status: 'rascunho',
  cooperativaEscolhida: '',
};

async function listarCooperativas(escopo: string | null): Promise<CooperativaOption[]> {
  const query = supabase.from('cooperativas').select('id, nome').order('nome');
  const { data, error } = await (escopo ? query.eq('id', escopo) : query);
  if (error) throw error;
  return data ?? [];
}

function resolverCooperativa(
  doPerfil: string | null,
  escolhidaNaTela: string,
  options?: CooperativaOption[],
): string {
  const escolhida = doPerfil || escolhidaNaTela || options?.[0]?.id || '';
  if (!escolhida) {
    throw new Error('Cadastre uma cooperativa antes de criar campanhas.');
  }
  return escolhida;
}

function precisaEscolherCooperativa(
  editing: SicoobCampaign | null,
  doPerfil: string | null,
  options?: CooperativaOption[],
): boolean {
  if (editing) return false;
  if (doPerfil) return false;
  return (options?.length ?? 0) > 1;
}

function parseNumeroOuNull(valor: string): number | null {
  if (!valor.trim()) return null;
  const n = Number(valor);
  return Number.isFinite(n) ? n : null;
}

function montarInputCampanha(
  form: CampaignFormState,
  doPerfil: string | null,
  options?: CooperativaOption[],
) {
  return {
    cooperativa_id: resolverCooperativa(doPerfil, form.cooperativaEscolhida, options),
    cost_center_id: form.costCenterId || null,
    nome: form.nome,
    objetivo: form.objetivo || null,
    publico_alvo: form.publicoAlvo || null,
    data_evento: form.dataEvento,
    data_limite_recebimento: form.dataLimiteRecebimento || null,
    verba_total: Number(form.verbaTotal) || 0,
    prazo_preparo_dias: parseNumeroOuNull(form.prazoPreparoDias),
    status: form.status,
  };
}

function formStateFromCampaign(campaign: SicoobCampaign): CampaignFormState {
  return {
    nome: campaign.nome,
    objetivo: campaign.objetivo ?? '',
    publicoAlvo: campaign.publico_alvo ?? '',
    dataEvento: campaign.data_evento,
    dataLimiteRecebimento: campaign.data_limite_recebimento ?? '',
    verbaTotal: String(campaign.verba_total),
    prazoPreparoDias: campaign.prazo_preparo_dias ? String(campaign.prazo_preparo_dias) : '',
    costCenterId: campaign.cost_center_id ?? '',
    status: campaign.status,
    cooperativaEscolhida: campaign.cooperativa_id,
  };
}

function varianteStatus(status: CampaignStatus): 'default' | 'secondary' | 'destructive' {
  if (status === 'ativa') return 'default';
  if (status === 'cancelada') return 'destructive';
  return 'secondary';
}

const ROTULO_STATUS: Record<CampaignStatus, string> = {
  rascunho: 'Rascunho',
  ativa: 'Ativa',
  encerrada: 'Encerrada',
  cancelada: 'Cancelada',
};

function varianteViabilidade(feasibility: ReturnType<typeof calcularViabilidadeCampanha>['feasibility']) {
  if (feasibility === 'inviavel') return 'destructive' as const;
  if (feasibility === 'apertado') return 'secondary' as const;
  if (feasibility === 'viavel') return 'default' as const;
  return 'outline' as const;
}

function ViabilidadeBadge({ campaign }: { campaign: SicoobCampaign }) {
  const resultado = calcularViabilidadeCampanha(
    campaign.data_limite_recebimento,
    campaign.prazo_preparo_dias,
  );
  return (
    <Badge variant={varianteViabilidade(resultado.feasibility)}>
      {rotuloViabilidade(resultado.feasibility)}
    </Badge>
  );
}

/** Duracao que a campanha ainda tem. Enquanto nao ha cronograma por etapa
 *  cadastrado, a janela total informada e dividida pelos marcos na proporcao
 *  de um cronograma tipico -- assim o painel mostra marcos coerentes sem
 *  inventar numeros que o negocio nao definiu. */
function distribuirPrazoTotal(prazoTotal: number) {
  const total = Math.max(prazoTotal, 1);
  return {
    arte: Math.max(1, Math.round(total * 0.25)),
    autorizacao: Math.max(1, Math.round(total * 0.1)),
    producao: Math.max(1, Math.round(total * 0.5)),
    transporte: Math.max(1, Math.round(total * 0.15)),
  };
}

function CronogramaDaCampanhaPainel({
  dataLimite,
  prazoTotal,
}: {
  dataLimite: string;
  prazoTotal: string;
}) {
  const dias = Number(prazoTotal);
  if (!dataLimite || !Number.isFinite(dias) || dias <= 0) return null;

  const cronograma = calcularCronogramaDaCampanha(dataLimite, distribuirPrazoTotal(dias));
  if (cronograma.marcos.length === 0) return null;

  return (
    <div className="space-y-2 rounded-md border p-3">
      <p className="text-sm font-medium">Cronograma sugerido (de tras para frente)</p>
      <ul className="space-y-1 text-sm">
        {cronograma.marcos.map((m) => (
          <li
            key={m.marco}
            className={m.atrasado ? 'text-destructive' : 'text-muted-foreground'}
          >
            {rotuloMarco(m.marco)}: {m.inicio} a {m.fim}
            {m.atrasado ? ' — ja passou do inicio previsto' : ''}
          </li>
        ))}
      </ul>
      {cronograma.proximaAcao ? (
        <p className="text-sm">
          Proxima acao: {rotuloMarco(cronograma.proximaAcao)}.
        </p>
      ) : (
        <p className="text-sm text-destructive">
          Nenhuma etapa cabe na janela ate a data limite de recebimento.
        </p>
      )}
    </div>
  );
}

function CooperativaField({
  visivel,
  value,
  onChange,
  options,
}: {
  visivel: boolean;
  value: string;
  onChange: (value: string) => void;
  options: CooperativaOption[];
}) {
  if (!visivel) return null;
  return (
    <div className="space-y-2">
      <Label htmlFor="camp-cooperativa">Cooperativa</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id="camp-cooperativa">
          <SelectValue placeholder="Selecione a cooperativa" />
        </SelectTrigger>
        <SelectContent>
          {options.map((coop) => (
            <SelectItem key={coop.id} value={coop.id}>
              {coop.nome}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function CostCenterField({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (value: string) => void;
  options: CostCenter[];
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor="camp-centro-custo">Centro de custo (opcional)</Label>
      <Select value={value || '__none__'} onValueChange={(v) => onChange(v === '__none__' ? '' : v)}>
        <SelectTrigger id="camp-centro-custo">
          <SelectValue placeholder="Sem centro de custo" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="__none__">Sem centro de custo</SelectItem>
          {options.map((cc) => (
            <SelectItem key={cc.id} value={cc.id}>
              {cc.codigo} — {cc.nome}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function StatusField({
  value,
  onChange,
}: {
  value: CampaignStatus;
  onChange: (value: CampaignStatus) => void;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor="camp-status">Status</Label>
      <Select value={value} onValueChange={(v) => onChange(v as CampaignStatus)}>
        <SelectTrigger id="camp-status">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {(Object.keys(ROTULO_STATUS) as CampaignStatus[]).map((status) => (
            <SelectItem key={status} value={status}>
              {ROTULO_STATUS[status]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function CampaignsTable({
  campaigns,
  isLoading,
  nomeDaCooperativa,
  quoteCounts,
  onEdit,
  onRemove,
  onManageQuotes,
  onOpenClosing,
}: {
  campaigns: SicoobCampaign[] | undefined;
  isLoading: boolean;
  nomeDaCooperativa: (id: string) => string;
  quoteCounts: Record<string, number>;
  onEdit: (row: SicoobCampaign) => void;
  onRemove: (row: SicoobCampaign) => void;
  onManageQuotes: (row: SicoobCampaign) => void;
  onOpenClosing: (row: SicoobCampaign) => void;
}) {
  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Carregando…</p>;
  }
  if ((campaigns ?? []).length === 0) {
    return <p className="text-sm text-muted-foreground">Nenhuma campanha cadastrada.</p>;
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Nome</TableHead>
          <TableHead>Cooperativa</TableHead>
          <TableHead>Data do evento</TableHead>
          <TableHead>Verba</TableHead>
          <TableHead>Orcamentos</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Viabilidade</TableHead>
          <TableHead className="sticky right-0 bg-card bg-gradient-to-r from-primary/5 to-primary/5 px-2 text-right">Acoes</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {(campaigns ?? []).map((row) => (
          <TableRow key={row.id}>
            <TableCell className="font-medium">{row.nome}</TableCell>
            <TableCell className="text-muted-foreground">
              {nomeDaCooperativa(row.cooperativa_id)}
            </TableCell>
            <TableCell>{row.data_evento}</TableCell>
            <TableCell>
              {row.verba_total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
            </TableCell>
            <TableCell>
              <Button
                variant="ghost"
                size="sm"
                className="gap-1 px-2"
                onClick={() => onManageQuotes(row)}
                aria-label={`Gerenciar orcamentos da campanha ${row.nome}`}
              >
                <Link2 className="h-3.5 w-3.5" />
                {quoteCounts[row.id] ?? 0}
              </Button>
            </TableCell>
            <TableCell>
              <Badge variant={varianteStatus(row.status)}>{ROTULO_STATUS[row.status]}</Badge>
            </TableCell>
            <TableCell>
              <ViabilidadeBadge campaign={row} />
            </TableCell>
            <TableCell className="sticky right-0 bg-card px-2 text-right">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => onOpenClosing(row)}
                aria-label={`Ver fechamento da campanha ${row.nome}`}
              >
                <PackageCheck className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" onClick={() => onEdit(row)} aria-label="Editar campanha">
                <Pencil className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Remover campanha"
                onClick={() => onRemove(row)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

const fmtBRL = (value: number | null | undefined) =>
  (value ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const rotuloOrcamento = (quote: CampaignQuoteLink) =>
  quote.quote_number || quote.id.slice(0, 8);

function CampaignQuotesTable({
  quotes,
  onUnlink,
  pending,
}: {
  quotes: CampaignQuoteLink[];
  onUnlink: (quoteId: string) => void;
  pending: boolean;
}) {
  if (quotes.length === 0) {
    return <p className="text-sm text-muted-foreground">Nenhum orcamento vinculado.</p>;
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Orcamento</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="text-right">Total</TableHead>
          <TableHead className="text-right">Acao</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {quotes.map((quote) => (
          <TableRow key={quote.id}>
            <TableCell className="font-medium">{rotuloOrcamento(quote)}</TableCell>
            <TableCell className="text-muted-foreground">{quote.status ?? '—'}</TableCell>
            <TableCell className="text-right">{fmtBRL(quote.total)}</TableCell>
            <TableCell className="text-right">
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Desvincular orcamento ${rotuloOrcamento(quote)}`}
                disabled={pending}
                onClick={() => onUnlink(quote.id)}
              >
                <Unlink className="h-4 w-4" />
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function CampaignQuoteLinker({
  available,
  value,
  onChange,
  onLink,
  pending,
}: {
  available: CampaignQuoteLink[];
  value: string;
  onChange: (quoteId: string) => void;
  onLink: () => void;
  pending: boolean;
}) {
  return (
    <div className="space-y-2 border-t pt-4">
      <Label htmlFor="camp-quote">Vincular orcamento sem campanha</Label>
      <div className="flex gap-2">
        <Select value={value} onValueChange={onChange}>
          <SelectTrigger id="camp-quote" className="flex-1">
            <SelectValue placeholder="Selecione um orcamento" />
          </SelectTrigger>
          <SelectContent>
            {available.map((quote) => (
              <SelectItem key={quote.id} value={quote.id}>
                {rotuloOrcamento(quote)} · {fmtBRL(quote.total)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button disabled={!value || pending} onClick={onLink}>
          <Link2 className="mr-2 h-4 w-4" /> Vincular
        </Button>
      </div>
      {available.length === 0 && (
        <p className="text-xs text-muted-foreground">
          Todos os orcamentos recentes ja estao em alguma campanha.
        </p>
      )}
    </div>
  );
}

function useCampaignQuotes(campaignId: string | null) {
  const queryClient = useQueryClient();
  const [quoteEscolhido, setQuoteEscolhido] = useState('');

  const { data: vinculados, isLoading } = useQuery({
    queryKey: ['campaign_quotes', campaignId],
    enabled: Boolean(campaignId),
    queryFn: () => campaignService.listLinkedQuotes(campaignId ?? ''),
  });

  const { data: disponiveis } = useQuery({
    queryKey: ['campaign_quotes_disponiveis'],
    enabled: Boolean(campaignId),
    queryFn: () => campaignService.listUnlinkedQuotes(),
  });

  const invalidar = () => {
    void queryClient.invalidateQueries({ queryKey: ['campaign_quotes', campaignId] });
    void queryClient.invalidateQueries({ queryKey: ['campaign_quotes_disponiveis'] });
    void queryClient.invalidateQueries({ queryKey: ['campaign_quotes_counts'] });
  };

  const vincular = useMutation({
    mutationFn: (quoteId: string) => campaignService.linkQuote(quoteId, campaignId ?? ''),
    onSuccess: () => {
      toast.success('Orcamento vinculado a campanha');
      setQuoteEscolhido('');
      invalidar();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const desvincular = useMutation({
    mutationFn: (quoteId: string) => campaignService.unlinkQuote(quoteId),
    onSuccess: () => {
      toast.success('Orcamento desvinculado');
      invalidar();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return {
    vinculados: vinculados ?? [],
    disponiveis: disponiveis ?? [],
    isLoading,
    quoteEscolhido,
    setQuoteEscolhido,
    vincular,
    desvincular,
  };
}

function CampaignBudgetSummary({
  comprometido,
  verbaTotal,
}: {
  comprometido: number;
  verbaTotal: number;
}) {
  const excedeVerba = comprometido > verbaTotal;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <Badge variant={excedeVerba ? 'destructive' : 'secondary'}>
        Comprometido: {fmtBRL(comprometido)}
      </Badge>
      <span className="text-muted-foreground">Verba da campanha: {fmtBRL(verbaTotal)}</span>
      {excedeVerba && (
        <span className="text-destructive">
          Os orcamentos vinculados ja passam da verba cadastrada.
        </span>
      )}
    </div>
  );
}

function CampaignQuotesDialog({
  campaign,
  onClose,
}: {
  campaign: SicoobCampaign | null;
  onClose: () => void;
}) {
  const {
    vinculados,
    disponiveis,
    isLoading,
    quoteEscolhido,
    setQuoteEscolhido,
    vincular,
    desvincular,
  } = useCampaignQuotes(campaign?.id ?? null);

  const comprometido = vinculados.reduce((soma, quote) => soma + (quote.total ?? 0), 0);

  return (
    <Dialog open={Boolean(campaign)} onOpenChange={(aberto) => !aberto && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Orcamentos da campanha</DialogTitle>
          <DialogDescription>
            {campaign?.nome} — a verba e consumida ja no orcamento, antes do pedido existir.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <CampaignBudgetSummary
            comprometido={comprometido}
            verbaTotal={campaign?.verba_total ?? 0}
          />

          {isLoading ? (
            <p className="text-sm text-muted-foreground">Carregando…</p>
          ) : (
            <CampaignQuotesTable
              quotes={vinculados}
              pending={desvincular.isPending}
              onUnlink={(quoteId) => desvincular.mutate(quoteId)}
            />
          )}

          <CampaignQuoteLinker
            available={disponiveis}
            value={quoteEscolhido}
            onChange={setQuoteEscolhido}
            pending={vincular.isPending}
            onLink={() => vincular.mutate(quoteEscolhido)}
          />
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Fechar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CampaignFormDialog({  isOpen,
  setIsOpen,
  editing,
  form,
  setForm,
  cooperativaDoPerfil,
  cooperatives,
  costCenters,
  onSave,
  isSaving,
}: {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  editing: SicoobCampaign | null;
  form: CampaignFormState;
  setForm: Dispatch<SetStateAction<CampaignFormState>>;
  cooperativaDoPerfil: string | null;
  cooperatives: CooperativaOption[] | undefined;
  costCenters: CostCenter[] | undefined;
  onSave: () => void;
  isSaving: boolean;
}) {
  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editing ? 'Editar campanha' : 'Nova campanha'}</DialogTitle>
          <DialogDescription>
            Defina o objetivo, o publico-alvo e o cronograma da campanha.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <CooperativaField
            visivel={precisaEscolherCooperativa(editing, cooperativaDoPerfil, cooperatives)}
            value={form.cooperativaEscolhida}
            onChange={(v) => setForm((f) => ({ ...f, cooperativaEscolhida: v }))}
            options={cooperatives ?? []}
          />
          <div className="space-y-2">
            <Label htmlFor="camp-nome">Nome</Label>
            <Input
              id="camp-nome"
              value={form.nome}
              onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))}
              maxLength={200}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="camp-objetivo">Objetivo</Label>
            <Textarea
              id="camp-objetivo"
              value={form.objetivo}
              onChange={(e) => setForm((f) => ({ ...f, objetivo: e.target.value }))}
              maxLength={2000}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="camp-publico">Publico-alvo</Label>
            <Textarea
              id="camp-publico"
              value={form.publicoAlvo}
              onChange={(e) => setForm((f) => ({ ...f, publicoAlvo: e.target.value }))}
              maxLength={2000}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="camp-data-evento">Data do evento</Label>
              <Input
                id="camp-data-evento"
                type="date"
                value={form.dataEvento}
                onChange={(e) => setForm((f) => ({ ...f, dataEvento: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="camp-data-limite">Data limite de recebimento</Label>
              <Input
                id="camp-data-limite"
                type="date"
                value={form.dataLimiteRecebimento}
                onChange={(e) => setForm((f) => ({ ...f, dataLimiteRecebimento: e.target.value }))}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="camp-verba">Verba total (R$)</Label>
              <Input
                id="camp-verba"
                type="number"
                min="0"
                step="0.01"
                value={form.verbaTotal}
                onChange={(e) => setForm((f) => ({ ...f, verbaTotal: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="camp-prazo-preparo">Prazo de preparo (dias)</Label>
              <Input
                id="camp-prazo-preparo"
                type="number"
                min="1"
                value={form.prazoPreparoDias}
                onChange={(e) => setForm((f) => ({ ...f, prazoPreparoDias: e.target.value }))}
                placeholder="Arte + producao + transporte"
              />
            </div>
          </div>
          <CostCenterField
            value={form.costCenterId}
            onChange={(v) => setForm((f) => ({ ...f, costCenterId: v }))}
            options={costCenters ?? []}
          />
          <CronogramaDaCampanhaPainel
            dataLimite={form.dataLimiteRecebimento}
            prazoTotal={form.prazoPreparoDias}
          />
          <StatusField value={form.status} onChange={(v) => setForm((f) => ({ ...f, status: v }))} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setIsOpen(false)}>
            Cancelar
          </Button>
          <Button onClick={onSave} disabled={isSaving || !form.nome.trim() || !form.dataEvento}>
            {isSaving ? 'Salvando…' : 'Salvar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function CampaignsPage() {
  const queryClient = useQueryClient();
  const { cooperativaId: cooperativaDoPerfil } = useAuth();
  const [editing, setEditing] = useState<SicoobCampaign | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState<CampaignFormState>(ESTADO_INICIAL);
  const [campanhaOrcamentos, setCampanhaOrcamentos] = useState<SicoobCampaign | null>(null);
  const [campanhaFechamento, setCampanhaFechamento] = useState<SicoobCampaign | null>(null);

  const { data: cooperatives } = useQuery({
    queryKey: ['cooperativas_options', cooperativaDoPerfil],
    queryFn: () => listarCooperativas(cooperativaDoPerfil),
  });

  const { data: costCenters } = useQuery({
    queryKey: ['cost_centers'],
    queryFn: () => costCenterService.list(),
  });

  const { data: campaigns, isLoading } = useQuery({
    queryKey: ['sicoob_campaigns'],
    queryFn: () => campaignService.list(),
  });

  const { data: quoteCounts } = useQuery({
    queryKey: ['campaign_quotes_counts'],
    queryFn: () => campaignService.countQuotesByCampaign(),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['sicoob_campaigns'] });

  const saveMutation = useMutation({
    mutationFn: () => {
      const input = montarInputCampanha(form, cooperativaDoPerfil, cooperatives);
      return editing ? campaignService.update(editing.id, input) : campaignService.create(input);
    },
    onSuccess: () => {
      toast.success(editing ? 'Campanha atualizada' : 'Campanha criada');
      setIsOpen(false);
      void invalidate();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => campaignService.remove(id),
    onSuccess: () => {
      toast.success('Campanha removida');
      void invalidate();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...ESTADO_INICIAL,
      cooperativaEscolhida: cooperativaDoPerfil || cooperatives?.[0]?.id || '',
    });
    setIsOpen(true);
  };

  const openEdit = (row: SicoobCampaign) => {
    setEditing(row);
    setForm(formStateFromCampaign(row));
    setIsOpen(true);
  };

  const nomeDaCooperativa = useMemo(
    () => (id: string) => cooperatives?.find((c) => c.id === id)?.nome ?? '—',
    [cooperatives],
  );

  const handleRemove = async (row: SicoobCampaign) => {
    const vinculados = await campaignService.countLinkedOrders(row.id);
    const orcamentos = quoteCounts?.[row.id] ?? 0;
    const detalhes: string[] = [];
    if (vinculados > 0) detalhes.push(`${vinculados} pedido(s) vinculado(s)`);
    if (orcamentos > 0) detalhes.push(`${orcamentos} orcamento(s) vinculado(s)`);
    const confirmed = await askConfirm({
      title: 'Remover campanha',
      description:
        detalhes.length > 0
          ? `"${row.nome}" tem ${detalhes.join(' e ')}. O vinculo sera removido, mas os registros permanecem.`
          : `Remover "${row.nome}"?`,
    });
    if (confirmed) removeMutation.mutate(row.id);
  };

  return (
    <>
      <PageSEO
        title="Campanhas institucionais"
        description="Campanhas sazonais com verba, publico-alvo e cronograma de preparo"
      />
      <div className="space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold">
              <Megaphone className="h-6 w-6" /> Campanhas institucionais
            </h1>
            <p className="text-sm text-muted-foreground">
              Cadastre o objetivo, a verba e a data do evento. O orcamento e o pedido do cooperado
              podem ser vinculados a uma campanha.
            </p>
          </div>
          <Button onClick={openCreate}>
            <Plus className="mr-2 h-4 w-4" /> Nova campanha
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Cadastro</CardTitle>
            <CardDescription>
              O prazo de preparo (arte + producao + transporte) e informado por voce; o sistema
              avisa se a janela ate a data limite comporta esse prazo e mostra o cronograma
              sugerido de tras para frente, etapa por etapa.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CampaignsTable
              campaigns={campaigns}
              isLoading={isLoading}
              nomeDaCooperativa={nomeDaCooperativa}
              quoteCounts={quoteCounts ?? {}}
              onEdit={openEdit}
              onRemove={(row) => void handleRemove(row)}
              onManageQuotes={setCampanhaOrcamentos}
              onOpenClosing={setCampanhaFechamento}
            />
          </CardContent>
        </Card>

        {campanhaFechamento && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">{campanhaFechamento.nome}</h2>
              <Button variant="ghost" size="sm" onClick={() => setCampanhaFechamento(null)}>
                Fechar extrato
              </Button>
            </div>
            <CampaignClosingCard
              campaignId={campanhaFechamento.id}
              campaignName={campanhaFechamento.nome}
            />
          </div>
        )}
      </div>

      <CampaignQuotesDialog
        campaign={campanhaOrcamentos}
        onClose={() => setCampanhaOrcamentos(null)}
      />

      <CampaignFormDialog
        isOpen={isOpen}
        setIsOpen={setIsOpen}
        editing={editing}
        form={form}
        setForm={setForm}
        cooperativaDoPerfil={cooperativaDoPerfil}
        cooperatives={cooperatives}
        costCenters={costCenters}
        onSave={() => saveMutation.mutate()}
        isSaving={saveMutation.isPending}
      />
    </>
  );
}