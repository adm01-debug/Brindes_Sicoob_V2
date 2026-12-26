import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { formatCurrency } from '@/lib/format';
import { sicoobOrderService } from '@/services/sicoob/orderService';

interface ReorderCatalogState {
  reorder_source_order_id: string | null;
  reorder_source_quote_id: string | null;
  catalog_revalidated_at: string | null;
  catalog_valid_until: string | null;
  catalog_stock_is_reserved: boolean;
  reorder_price_changed_items: number;
}

interface PriceChangedItem {
  id: string;
  product_name: string;
  color_name: string | null;
  size_code: string | null;
  quantity: number;
  unit_price: number;
  historical_unit_price: number | null;
  catalog_minimum_quantity: number | null;
  catalog_available_stock: number | null;
}

interface ReorderCatalogValidityBannerProps {
  quoteId?: string;
  hasUnsavedChanges?: boolean;
  canRevalidate?: boolean;
  onRevalidated?: () => void | Promise<void>;
}

function formatDateTime(value: string | null): string {
  if (!value) return 'não informada';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'inválida';
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
}

function ValidityIcon({ expired }: { expired: boolean }) {
  return expired ? <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
    : <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />;
}

/** `record` muda a cada recarga do orçamento, o que refaz a busca após reconsultar. */
function usePriceChangedItems(quoteId: string, record: ReorderCatalogState) {
  const [result, setResult] = useState<{ items: PriceChangedItem[] | null; failed: boolean }>(
    { items: null, failed: false },
  );
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setResult({ items: null, failed: false });
    const fetchItems = async () => {
      // rls-allow: itens de um orçamento específico; RLS valida o acesso pelo orçamento
      const { data, error } = await supabase.from('quote_items')
        .select('id,product_name,color_name,size_code,quantity,unit_price,historical_unit_price,catalog_minimum_quantity,catalog_available_stock')
        .eq('quote_id', quoteId).eq('price_changed', true).order('sort_order');
      if (active) setResult({ items: error ? null : data, failed: Boolean(error) });
    };
    void fetchItems();
    return () => { active = false; };
  }, [quoteId, record, attempt]);

  return { ...result, retry: () => setAttempt((value) => value + 1) };
}

const NOT_INFORMED = 'não informado';

/** Cor e tamanho distinguem variantes do mesmo produto, que podem ter preços diferentes. */
function variantSuffix(item: PriceChangedItem): string {
  const variant = [item.color_name, item.size_code].filter(Boolean).join(' · ');
  return variant ? ` (${variant})` : '';
}

function PriceChangedItems({ quoteId, record, readOnly }: {
  quoteId: string; record: ReorderCatalogState; readOnly: boolean;
}) {
  const { items, failed, retry } = usePriceChangedItems(quoteId, record);

  if (failed) {
    return <p role="alert" className="text-xs">Não foi possível carregar os itens que mudaram de preço.{' '}
      <button type="button" className="font-semibold underline" onClick={retry}>Tentar novamente</button></p>;
  }
  if (!items) return <p role="status" className="text-xs opacity-90">Carregando itens que mudaram de preço...</p>;
  if (items.length === 0) {
    // Lista vazia sem erro: o RLS de quote_items esconde os itens ou um salvamento zerou price_changed.
    return <p className="text-xs">Detalhe por item indisponível para este acesso ou apagado por um salvamento.
      {!readOnly && ' Reconsultar refaz os itens a partir da origem e substitui quantidade, preço e personalização salvos.'}</p>;
  }
  return <ul aria-label="Itens que mudaram de preço" className="space-y-1 text-xs">
    {items.map((item) => <li key={item.id}>
      <span className="font-medium">{item.product_name}</span>{variantSuffix(item)}: preço antigo{' '}
      {item.historical_unit_price === null ? NOT_INFORMED : formatCurrency(item.historical_unit_price)}, novo{' '}
      {formatCurrency(item.unit_price)} · quantidade {item.quantity} · mínimo{' '}
      {item.catalog_minimum_quantity ?? NOT_INFORMED} · estoque {item.catalog_available_stock ?? NOT_INFORMED}
    </li>)}
  </ul>;
}

function CatalogValidityContent({ quoteId, state, expired, unsaved, readOnly }: {
  quoteId: string; state: ReorderCatalogState; expired: boolean; unsaved: boolean; readOnly: boolean;
}) {
  return <div className="flex items-start gap-3"><ValidityIcon expired={expired} /><div className="space-y-1">
    <p className="text-sm font-semibold">{expired ? 'Revalide preço e disponibilidade' : 'Consulta atual do catálogo registrada'}</p>
    <p className="text-xs leading-relaxed opacity-90">Consulta: {formatDateTime(state.catalog_revalidated_at)} · válida até{' '}
      {formatDateTime(state.catalog_valid_until)}. O saldo exibido é informativo e não reserva estoque no fornecedor.</p>
    {state.reorder_price_changed_items > 0 && <p className="text-xs font-medium">
      {state.reorder_price_changed_items} item(ns) mudaram de preço em relação à origem.</p>}
    {state.reorder_price_changed_items > 0 && <PriceChangedItems quoteId={quoteId} record={state} readOnly={readOnly} />}
    {unsaved && <p className="text-xs font-medium">Salve ou descarte as alterações locais antes de reconsultar.</p>}
    {readOnly && <p className="text-xs font-medium">Reabra a versão vigente antes de reconsultar o catálogo.</p>}
  </div></div>;
}

function RevalidateButton({ loading, disabled, onClick }: { loading: boolean; disabled: boolean; onClick: () => void }) {
  return <Button type="button" variant="outline" size="sm" className="shrink-0 gap-2 bg-background/80"
    disabled={loading || disabled} onClick={onClick}>
    {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-4 w-4" aria-hidden="true" />}
    {loading ? 'Reconsultando' : 'Reconsultar agora'}
  </Button>;
}

function isCatalogExpired(state: ReorderCatalogState | null): boolean {
  if (!state?.catalog_valid_until) return true;
  return new Date(state.catalog_valid_until).getTime() <= Date.now();
}

async function revalidateCatalog(args: {
  quoteId: string; load: () => Promise<void>; onRevalidated?: () => void | Promise<void>;
  setRevalidating: (value: boolean) => void;
}): Promise<void> {
  args.setRevalidating(true);
  try {
    const result = await sicoobOrderService.revalidateReorderQuote(args.quoteId);
    toast.success('Catálogo reconsultado', { description: result.priceChangedItems > 0
      ? `${result.priceChangedItems} item(ns) receberam o preço atual. Revise o total antes de continuar.`
      : 'Preço, mínimo e estoque foram confirmados novamente.' });
    await args.load();
    await args.onRevalidated?.();
  } catch (error) {
    toast.error('Não foi possível revalidar a recompra', { description: error instanceof Error ? error.message : 'Tente novamente em alguns instantes.' });
  } finally { args.setRevalidating(false); }
}

function useCatalogRecord(quoteId?: string) {
  const [state, setState] = useState<ReorderCatalogState | null>(null);
  const [loading, setLoading] = useState(Boolean(quoteId));
  const load = useCallback(async () => {
    if (!quoteId) { setState(null); setLoading(false); return; }
    // rls-allow: lookup por id específico; RLS valida ownership e organização do orçamento
    const { data, error } = await supabase.from('quotes')
      .select('reorder_source_order_id,reorder_source_quote_id,catalog_revalidated_at,catalog_valid_until,catalog_stock_is_reserved,reorder_price_changed_items')
      .eq('id', quoteId).maybeSingle();
    if (!error) setState(data);
    setLoading(false);
  }, [quoteId]);
  useEffect(() => { void load(); }, [load]);
  const expired = useMemo(() => isCatalogExpired(state), [state]);
  return { state, loading, load, expired };
}

export function ReorderCatalogValidityBanner({
  quoteId,
  hasUnsavedChanges = false,
  canRevalidate = true,
  onRevalidated,
}: ReorderCatalogValidityBannerProps) {
  const [revalidating, setRevalidating] = useState(false);
  const { state, loading, load, expired } = useCatalogRecord(quoteId);

  if (!quoteId || loading || !state) return null;
  if (!state.reorder_source_order_id && !state.reorder_source_quote_id) return null;

  const handleRevalidate = async () => {
    if (hasUnsavedChanges || !canRevalidate) return;
    await revalidateCatalog({ quoteId, load, onRevalidated, setRevalidating });
  };

  return (
    <div
      data-testid="reorder-catalog-validity"
      className={
        expired
          ? 'flex flex-col gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-amber-900 dark:text-amber-100 sm:flex-row sm:items-center sm:justify-between'
          : 'flex flex-col gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-4 text-emerald-900 dark:text-emerald-100 sm:flex-row sm:items-center sm:justify-between'
      }
    >
      <CatalogValidityContent quoteId={quoteId} state={state} expired={expired} unsaved={hasUnsavedChanges} readOnly={!canRevalidate} />
      <RevalidateButton loading={revalidating} disabled={hasUnsavedChanges || !canRevalidate} onClick={handleRevalidate} />
    </div>
  );
}
