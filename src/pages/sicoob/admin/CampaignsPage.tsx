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
import { Plus, Pencil, Trash2, Megaphone } from 'lucide-react';
import { toast } from 'sonner';
import { askConfirm } from '@/stores/useConfirmDialogStore';
import { useAuth } from '@/contexts/AuthContext';
import {
  campaignService,
  type CampaignStatus,
  type SicoobCampaign,
} from '@/services/sicoob/campaignService';
import { costCenterService, type CostCenter } from '@/services/sicoob/costCenterService';
import { calcularViabilidadeCampanha, rotuloViabilidade } from '@/lib/sicoob/campaignTimeline';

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
  onEdit,
  onRemove,
}: {
  campaigns: SicoobCampaign[] | undefined;
  isLoading: boolean;
  nomeDaCooperativa: (id: string) => string;
  onEdit: (row: SicoobCampaign) => void;
  onRemove: (row: SicoobCampaign) => void;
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
          <TableHead>Status</TableHead>
          <TableHead>Viabilidade</TableHead>
          <TableHead className="text-right">Acoes</TableHead>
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
              <Badge variant={varianteStatus(row.status)}>{ROTULO_STATUS[row.status]}</Badge>
            </TableCell>
            <TableCell>
              <ViabilidadeBadge campaign={row} />
            </TableCell>
            <TableCell className="text-right">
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

function CampaignFormDialog({
  isOpen,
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
    const confirmed = await askConfirm({
      title: 'Remover campanha',
      description:
        vinculados > 0
          ? `"${row.nome}" tem ${vinculados} pedido(s) vinculado(s). O vinculo sera removido, mas os pedidos permanecem.`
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
              Cadastre o objetivo, a verba e a data do evento. O pedido do cooperado pode ser
              vinculado a uma campanha ativa.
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
              so avisa se a janela ate a data limite de recebimento ainda comporta esse prazo.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CampaignsTable
              campaigns={campaigns}
              isLoading={isLoading}
              nomeDaCooperativa={nomeDaCooperativa}
              onEdit={openEdit}
              onRemove={(row) => void handleRemove(row)}
            />
          </CardContent>
        </Card>
      </div>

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