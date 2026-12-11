import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, FileUp, Loader2, MapPinned, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { OrderStatus } from '@/types/sicoob/orders';
import { canEditOrderDistribution, parseDistributionCsv } from '@/lib/sicoob/orderDistribution';
import { orderDistributionService, type OrderItemDestinationInput } from '@/services/sicoob/orderDistributionService';
import { useCooperativaActivePas, useOrderItemDistributionBalance } from '@/hooks/sicoob/useOrderItemDistribution';

interface OrderDestinationDistributionCardProps {
  orderId: string;
  orderStatus: OrderStatus;
  cooperativeId: string | null;
  canManage: boolean;
}

interface DistributionRow {
  key: string;
  order_item_id: string;
  pa_id: string;
  quantity: number;
  required_date: string;
  restrictions: string;
}

function emptyRow(orderItemId: string): DistributionRow {
  return { key: `${orderItemId}-${Math.random().toString(36).slice(2)}`, order_item_id: orderItemId, pa_id: '', quantity: 0, required_date: '', restrictions: '' };
}

function useDistributionRows(orderId: string, itemIds: string[]) {
  const [rows, setRows] = useState<DistributionRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (itemIds.length === 0 || loaded) return;
    let active = true;
    void orderDistributionService.listDestinations(itemIds).then(destinations => {
      if (!active) return;
      setRows(destinations.map(d => ({
        key: d.id, order_item_id: d.order_item_id, pa_id: d.pa_id, quantity: d.quantity,
        required_date: d.required_date ?? '', restrictions: d.restrictions ?? '',
      })));
      setLoaded(true);
    });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId, itemIds.join(','), loaded]);
  return { rows, setRows, loaded };
}

function distributedByItem(rows: DistributionRow[]): Map<string, number> {
  const map = new Map<string, number>();
  rows.forEach(row => map.set(row.order_item_id, (map.get(row.order_item_id) ?? 0) + (row.quantity || 0)));
  return map;
}

function BalanceSummary({ balance, rows }: { balance: ReturnType<typeof useOrderItemDistributionBalance>['data']; rows: DistributionRow[] }) {
  const distributed = distributedByItem(rows);
  const items = balance ?? [];
  const distinctDestinations = new Set(rows.filter(r => r.pa_id).map(r => r.pa_id)).size;
  return (
    <div className="space-y-2">
      {items.map(item => {
        const current = distributed.get(item.order_item_id) ?? 0;
        const pending = item.quantity - current;
        return (
          <div key={item.order_item_id} className="flex items-center justify-between rounded-lg border bg-muted/20 p-2 text-sm">
            <span className="font-medium">{item.product_name}</span>
            <div className="flex items-center gap-2">
              <Badge variant={pending > 0 ? 'warning' : 'secondary'}>{current}/{item.quantity} distribuído</Badge>
              {pending > 0 && <span className="text-xs text-muted-foreground">saldo: {pending}</span>}
              {pending < 0 && <Badge variant="destructive">excedido em {-pending}</Badge>}
            </div>
          </div>
        );
      })}
      {distinctDestinations > 1 && (
        <div className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/5 p-3 text-xs text-warning-foreground">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{distinctDestinations} destinos distintos podem elevar o custo total de frete e o prazo de entrega. Confirme com a transportadora na aba Logística antes de despachar.</span>
        </div>
      )}
    </div>
  );
}

interface DistributionRowEditorProps {
  row: DistributionRow;
  items: { order_item_id: string; product_name: string }[];
  pas: { id: string; nome: string; codigo: string }[];
  editable: boolean;
  onChange: (key: string, patch: Partial<DistributionRow>) => void;
  onRemove: (key: string) => void;
}

function DistributionRowEditor({ row, items, pas, editable, onChange, onRemove }: DistributionRowEditorProps) {
  return (
    <div className="grid grid-cols-1 gap-2 rounded-lg border p-3 md:grid-cols-[1fr_1fr_90px_140px_1fr_auto] md:items-end">
      <div className="space-y-1">
        <Label className="text-xs">Item</Label>
        <Select value={row.order_item_id} onValueChange={value => onChange(row.key, { order_item_id: value })} disabled={!editable}>
          <SelectTrigger><SelectValue placeholder="Item" /></SelectTrigger>
          <SelectContent>{items.map(item => <SelectItem key={item.order_item_id} value={item.order_item_id}>{item.product_name}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <Label className="text-xs">PA destino</Label>
        <Select value={row.pa_id} onValueChange={value => onChange(row.key, { pa_id: value })} disabled={!editable}>
          <SelectTrigger><SelectValue placeholder="Selecione o PA" /></SelectTrigger>
          <SelectContent>{pas.map(pa => <SelectItem key={pa.id} value={pa.id}>{pa.nome} ({pa.codigo})</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <Label className="text-xs">Qtd.</Label>
        <Input type="number" min={0} value={row.quantity} disabled={!editable} onChange={event => onChange(row.key, { quantity: Number(event.target.value) || 0 })} />
      </div>
      <div className="space-y-1">
        <Label className="text-xs">Data necessária</Label>
        <Input type="date" value={row.required_date} disabled={!editable} onChange={event => onChange(row.key, { required_date: event.target.value })} />
      </div>
      <div className="space-y-1">
        <Label className="text-xs">Restrições</Label>
        <Input value={row.restrictions} disabled={!editable} placeholder="Ex.: entregar pela manhã" onChange={event => onChange(row.key, { restrictions: event.target.value })} />
      </div>
      {editable && (
        <Button variant="ghost" size="icon" className="text-destructive" onClick={() => onRemove(row.key)} aria-label="Remover destino">
          <Trash2 className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
}

export function OrderDestinationDistributionCard({ orderId, orderStatus, cooperativeId, canManage }: OrderDestinationDistributionCardProps) {
  const queryClient = useQueryClient();
  const balanceQuery = useOrderItemDistributionBalance(orderId);
  const pasQuery = useCooperativaActivePas(cooperativeId);
  const itemIds = useMemo(() => (balanceQuery.data ?? []).map(item => item.order_item_id), [balanceQuery.data]);
  const { rows, setRows, loaded } = useDistributionRows(orderId, itemIds);
  const [csvText, setCsvText] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const editable = canManage && canEditOrderDistribution(orderStatus);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const pasById = new Map((pasQuery.data ?? []).map(pa => [pa.id, pa]));
      const payload: OrderItemDestinationInput[] = rows
        .filter(row => row.pa_id && row.order_item_id && row.quantity > 0)
        .map(row => {
          const pa = pasById.get(row.pa_id);
          return {
            order_item_id: row.order_item_id,
            pa_id: row.pa_id,
            destination_name: pa?.nome ?? 'Destino sem nome',
            address_snapshot: pa ? { codigo: pa.codigo, endereco: pa.endereco, cidade: pa.cidade, uf: pa.uf } : {},
            quantity: row.quantity,
            required_date: row.required_date || null,
            restrictions: row.restrictions.trim() || null,
          };
        });
      await orderDistributionService.distribute(orderId, payload);
    },
    onSuccess: () => {
      toast.success('Distribuição por destino salva.');
      void queryClient.invalidateQueries({ queryKey: ['sicoob-order-item-distribution-balance', orderId] });
    },
    onError: error => toast.error('Não foi possível salvar a distribuição.', { description: error instanceof Error ? error.message : undefined }),
  });

  const handleImportCsv = () => {
    const items = (balanceQuery.data ?? []).map(item => ({ order_item_id: item.order_item_id, product_name: item.product_name }));
    const { rows: imported, errors } = parseDistributionCsv(csvText, items);
    if (errors.length > 0) toast.warning(`${errors.length} linha(s) com problema na importação.`, { description: errors.slice(0, 3).join(' | ') });
    if (imported.length === 0) return;
    const pasByCodigo = new Map((pasQuery.data ?? []).map(pa => [pa.codigo, pa.id]));
    setRows(current => [
      ...current,
      ...imported.flatMap(row => {
        const paId = pasByCodigo.get(row.pa_codigo);
        if (!paId) { toast.error(`PA "${row.pa_codigo}" não encontrado ou inativo nesta cooperativa.`); return []; }
        return [{ key: emptyRow(row.order_item_id).key, order_item_id: row.order_item_id, pa_id: paId, quantity: row.quantity, required_date: row.required_date ?? '', restrictions: row.restrictions ?? '' }];
      }),
    ]);
    setCsvText('');
    toast.success(`${imported.length} linha(s) importada(s). Revise e salve.`);
  };

  if (balanceQuery.isLoading) {
    return <Card><CardContent className="p-8 text-center text-sm text-muted-foreground"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></CardContent></Card>;
  }
  if ((balanceQuery.data ?? []).length === 0) return null;
  if (!loaded) {
    return <Card><CardContent className="p-8 text-center text-sm text-muted-foreground"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></CardContent></Card>;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2"><MapPinned className="h-5 w-5" />Distribuição por destino (PLB-23)</CardTitle>
        <CardDescription>Divida as quantidades deste pedido entre vários PAs, com data necessária e restrições, sem precisar abrir um pedido separado por destino.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <BalanceSummary balance={balanceQuery.data} rows={rows} />
        <div className="space-y-2">
          {rows.map(row => (
            <DistributionRowEditor
              key={row.key}
              row={row}
              items={balanceQuery.data ?? []}
              pas={pasQuery.data ?? []}
              editable={editable}
              onChange={(key, patch) => setRows(curr => curr.map(r => r.key === key ? { ...r, ...patch } : r))}
              onRemove={key => setRows(curr => curr.filter(r => r.key !== key))}
            />
          ))}
        </div>
        {editable && (
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setRows(curr => [...curr, emptyRow((balanceQuery.data ?? [])[0]?.order_item_id ?? '')])}>
              <Plus className="mr-2 h-4 w-4" />Adicionar destino
            </Button>
            <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
              {saveMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}Salvar distribuição
            </Button>
          </div>
        )}
        {editable && (
          <div className="space-y-2 rounded-lg border border-dashed p-3">
            <Label className="text-xs flex items-center gap-2"><FileUp className="h-4 w-4" />Importar planilha (CSV com `;`): codigo_pa;produto;quantidade;data_necessaria;restricoes</Label>
            <Textarea rows={3} value={csvText} onChange={event => setCsvText(event.target.value)} placeholder={'PA001;Caneta Sicoob;50;2027-03-01;Entregar pela manhã'} />
            <div className="flex items-center gap-2">
              <input ref={fileInputRef} type="file" accept=".csv,.txt" className="hidden" onChange={async event => {
                const file = event.target.files?.[0];
                if (file) setCsvText(await file.text());
                event.target.value = '';
              }} />
              <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>Carregar arquivo</Button>
              <Button variant="outline" size="sm" onClick={handleImportCsv} disabled={!csvText.trim()}>Importar linhas</Button>
            </div>
          </div>
        )}
        {!editable && <p className="text-xs text-muted-foreground">Pedido em separação ou além: distribuição não pode mais ser alterada.</p>}
      </CardContent>
    </Card>
  );
}