/**
 * PriceFreshnessThresholdEditor
 *
 * Editor inline (Popover) para configurar a janela de validade de preço
 * (30/60/90 dias) de UM produto. Visível apenas para admins.
 *
 * Grava em `public.product_price_freshness_overrides` (RLS admin-only).
 * O override local sempre tem precedência sobre o valor do BD externo.
 */
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Settings2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/AuthContext';
import { hasRequiredRole } from '@/lib/access/role-policy';
import {
  ALLOWED_FRESHNESS_THRESHOLDS,
  useProductFreshnessOverride,
  useUpsertFreshnessOverride,
  useDeleteFreshnessOverride,
  type FreshnessThreshold,
} from '@/hooks/useProductFreshnessOverride';

interface Props {
  productId: string;
  /** Valor efetivo atual usado pelo badge (override > externo > 60). */
  currentEffectiveDays: number;
}

function resolveInitialThreshold(
  overrideDays: number | undefined,
  currentDays: number,
): FreshnessThreshold {
  if (overrideDays !== undefined) return overrideDays as FreshnessThreshold;
  if (ALLOWED_FRESHNESS_THRESHOLDS.includes(currentDays as FreshnessThreshold))
    return currentDays as FreshnessThreshold;
  return 60;
}

function ThresholdOptions({
  selected,
  onChange,
}: {
  selected: FreshnessThreshold;
  onChange: (value: FreshnessThreshold) => void;
}) {
  return (
    <RadioGroup
      value={String(selected)}
      onValueChange={(value) => onChange(Number(value) as FreshnessThreshold)}
      className="gap-2"
    >
      {ALLOWED_FRESHNESS_THRESHOLDS.map((days) => (
        <div key={days} className="flex items-center gap-2">
          <RadioGroupItem value={String(days)} id={`pft-${days}`} />
          <Label
            htmlFor={`pft-${days}`}
            className="flex flex-1 cursor-pointer items-center justify-between text-sm"
          >
            <span>{days} dias</span>
            {days === 60 && <span className="text-[10px] text-muted-foreground">padrão</span>}
          </Label>
        </div>
      ))}
    </RadioGroup>
  );
}

function ThresholdActions({
  isOverride,
  busy,
  changed,
  saving,
  onReset,
  onSave,
}: {
  isOverride: boolean;
  busy: boolean;
  changed: boolean;
  saving: boolean;
  onReset: () => void;
  onSave: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 pt-1">
      <Button
        variant="ghost"
        size="sm"
        className="text-xs"
        disabled={!isOverride || busy}
        onClick={onReset}
      >
        Restaurar padrão
      </Button>
      <Button size="sm" className="text-xs" disabled={busy || !changed} onClick={onSave}>
        {saving ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : null}Salvar
      </Button>
    </div>
  );
}

function ThresholdPanel({
  selected,
  onChange,
  actions,
  footer,
}: {
  selected: FreshnessThreshold;
  onChange: (value: FreshnessThreshold) => void;
  actions: Parameters<typeof ThresholdActions>[0];
  footer?: ReactNode;
}) {
  return (
    <PopoverContent className="w-72" align="start">
      <div className="space-y-3">
        <div>
          <h4 className="text-sm font-semibold text-foreground">Validade do preço</h4>
          <p className="mt-1 text-xs text-muted-foreground">
            Define quando o sistema avisará que o preço pode estar defasado para este produto.
          </p>
        </div>
        <ThresholdOptions selected={selected} onChange={onChange} />
        <ThresholdActions {...actions} />
        {footer}
      </div>
    </PopoverContent>
  );
}

function ThresholdTrigger({
  currentEffectiveDays,
  isOverride,
}: {
  currentEffectiveDays: number;
  isOverride: boolean;
}) {
  return (
    <PopoverTrigger asChild>
      <Button
        variant="ghost"
        size="sm"
        className="h-7 gap-1.5 text-[11px] text-muted-foreground hover:text-foreground"
        aria-label="Configurar validade do preço"
      >
        <Settings2 className="h-3.5 w-3.5" />
        Validade: {currentEffectiveDays}d
        {isOverride && (
          <span className="ml-0.5 rounded bg-primary/10 px-1 text-[10px] font-semibold text-primary">
            custom
          </span>
        )}
      </Button>
    </PopoverTrigger>
  );
}

function AllOverridesLink({ onNavigate }: { onNavigate: () => void }) {
  return (
    <Link
      to="/admin/validade-precos"
      onClick={onNavigate}
      className="block border-t pt-2 text-xs text-primary hover:underline"
    >
      Ver todos os produtos com validade customizada
    </Link>
  );
}

export function PriceFreshnessThresholdEditor({ productId, currentEffectiveDays }: Props) {
  const { roles } = useAuth();
  const [open, setOpen] = useState(false);
  const { data: override, isLoading } = useProductFreshnessOverride(productId);
  const upsert = useUpsertFreshnessOverride();
  const remove = useDeleteFreshnessOverride();

  // Estado local controla a seleção dentro do popover.
  const initial = resolveInitialThreshold(override?.threshold_days, currentEffectiveDays);
  const [selected, setSelected] = useState<FreshnessThreshold>(initial);

  // Mesmo recorte da rota /admin/validade-precos: gestor de compras não grava aqui.
  if (!hasRequiredRole(roles, 'supervisor')) return null;

  const isOverride = !!override;
  const busy = [upsert.isPending, remove.isPending, isLoading].some(Boolean);
  const close = () => setOpen(false);

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setSelected(initial);
      }}
    >
      <ThresholdTrigger currentEffectiveDays={currentEffectiveDays} isOverride={isOverride} />
      <ThresholdPanel
        selected={selected}
        onChange={setSelected}
        actions={{
          isOverride,
          busy,
          changed: selected !== initial,
          saving: upsert.isPending,
          onReset: () => remove.mutate(productId, { onSuccess: close }),
          onSave: () => upsert.mutate({ productId, thresholdDays: selected }, { onSuccess: close }),
        }}
        footer={<AllOverridesLink onNavigate={close} />}
      />
    </Popover>
  );
}
