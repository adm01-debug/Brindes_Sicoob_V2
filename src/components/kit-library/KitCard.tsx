import type { ComponentType } from "react";
/**
 * Kit Card — Cartão visual rico para "Meus Kits" e "Sugeridos".
 */
import * as Lucide from 'lucide-react';
import { Star, Pencil, Copy, Trash2, Wand2, Tag as TagIcon, Layers, Pin, Eye, Archive } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Checkbox } from '@/components/ui/checkbox';
import { formatCurrency } from '@/lib/kit-builder';
import { cn } from '@/lib/utils';

export interface KitCardData {
  id: string;
  name: string;
  description?: string | null;
  tag?: string | null;
  color: string;
  icon: string;
  totalPrice: number;
  itemsCount: number;
  isFavorite?: boolean;
  isPinned?: boolean;
  badge?: string;
  usageBadge?: string;
  /** Cliente já abriu o link público desse kit ao menos uma vez. */
  viewedByClient?: boolean;
  /** Última visualização do cliente (ISO) — usado em tooltip. */
  lastViewedAt?: string | null;
}

interface Props {
  data: KitCardData;
  variant: 'mine' | 'template';
  onEdit?: () => void;
  onDuplicate?: () => void;
  onDelete?: () => void;
  onToggleFavorite?: () => void;
  onTogglePin?: () => void;
  onArchive?: () => void;
  onUseTemplate?: () => void;
  isBusy?: boolean;
  /** Liga a marcação de kits para comparação lado a lado. */
  selectable?: boolean;
  selected?: boolean;
  onToggleSelect?: () => void;
}

function ClientViewedBadge({ data }: { readonly data: KitCardData }) {
  if (!data.viewedByClient) return null;
  const message = data.lastViewedAt
    ? `Visualizado pelo cliente em ${new Date(data.lastViewedAt).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`
    : 'Visualizado pelo cliente';
  return <TooltipProvider><Tooltip><TooltipTrigger asChild><Badge variant="outline" className="text-[10px] gap-1 border-success/40 text-success bg-success/10"><Eye className="h-3 w-3" />Visto</Badge></TooltipTrigger><TooltipContent>{message}</TooltipContent></Tooltip></TooltipProvider>;
}

function KitBadges({ data }: { readonly data: KitCardData }) {
  return <>{data.badge && <Badge variant={data.badge === 'Popular' ? 'default' : 'outline'} className={cn('text-[10px]', data.badge === 'Popular' && 'bg-warning/15 text-warning border-warning/30')}>{data.badge}</Badge>}{data.usageBadge && <Badge variant="secondary" className="text-[10px] gap-1">{data.usageBadge}</Badge>}<ClientViewedBadge data={data} /></>;
}

function KitHeaderActions({ data, variant, onTogglePin, onToggleFavorite }: Pick<Props, 'data' | 'variant' | 'onTogglePin' | 'onToggleFavorite'>) {
  if (variant !== 'mine') return null;
  return <div className="flex items-center gap-0.5 shrink-0">{onTogglePin && <TooltipProvider><Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8" onClick={onTogglePin} aria-label={data.isPinned ? 'Desafixar' : 'Fixar em destaque'}><Pin className={cn('h-4 w-4 transition-colors', data.isPinned ? 'fill-primary text-primary' : 'text-muted-foreground')} /></Button></TooltipTrigger><TooltipContent>{data.isPinned ? 'Desafixar' : 'Fixar em destaque'}</TooltipContent></Tooltip></TooltipProvider>}{onToggleFavorite && <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onToggleFavorite} aria-label={data.isFavorite ? 'Remover dos favoritos' : 'Favoritar'}><Star className={cn('h-4 w-4 transition-colors', data.isFavorite ? 'fill-yellow-400 text-yellow-400' : 'text-muted-foreground')} /></Button>}</div>;
}

function KitFooterActions(props: Pick<Props, 'variant' | 'onEdit' | 'onDuplicate' | 'onDelete' | 'onArchive' | 'onUseTemplate' | 'isBusy'>) {
  if (props.variant === 'template') return <Button size="sm" onClick={props.onUseTemplate} disabled={props.isBusy} className="gap-1"><Wand2 className="h-3.5 w-3.5" />Usar</Button>;
  return <>{props.onArchive && <TooltipProvider><Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8" onClick={props.onArchive} aria-label="Arquivar"><Archive className="h-4 w-4" /></Button></TooltipTrigger><TooltipContent>Arquivar</TooltipContent></Tooltip></TooltipProvider>}<Button variant="ghost" size="icon" className="h-8 w-8" onClick={props.onEdit} aria-label="Editar"><Pencil className="h-4 w-4" /></Button><Button variant="ghost" size="icon" className="h-8 w-8" onClick={props.onDuplicate} aria-label="Duplicar"><Copy className="h-4 w-4" /></Button><Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={props.onDelete} aria-label="Excluir"><Trash2 className="h-4 w-4" /></Button></>;
}

export function KitCard({
  data, variant, onEdit, onDuplicate, onDelete, onArchive, onToggleFavorite, onTogglePin, onUseTemplate, isBusy,
  selectable = false, selected = false, onToggleSelect,
}: Props) {
  const Icon =
    (Lucide as unknown as Record<string, ComponentType<{ className?: string }>>)[data.icon] ||
    Lucide.Package;

  return (
    <Card className={cn(
      'group relative overflow-hidden hover:shadow-lg transition-all',
      data.isPinned && 'ring-2 ring-primary/50',
    )}>
      <div className="h-1.5 w-full" style={{ background: data.color }} aria-hidden />

      {selectable && (
        <div className="flex items-center gap-2 px-4 pt-3">
          <Checkbox
            id={`comparar-${data.id}`}
            checked={selected}
            onCheckedChange={() => onToggleSelect?.()}
          />
          <label
            htmlFor={`comparar-${data.id}`}
            className="cursor-pointer text-[10px] font-medium uppercase tracking-wider text-muted-foreground"
          >
            Comparar
          </label>
        </div>
      )}

      <CardContent className="p-4 space-y-3">
        <div className="flex items-start gap-3">
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0 border"
            style={{ background: `${data.color}1A`, borderColor: `${data.color}40`, color: data.color }}
            aria-hidden
          >
            <Icon className="h-6 w-6" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-display font-semibold truncate">{data.name}</h3>
              <KitBadges data={data} />
            </div>
            {data.description && (
              <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{data.description}</p>
            )}
          </div>

          <KitHeaderActions data={data} variant={variant} onTogglePin={onTogglePin} onToggleFavorite={onToggleFavorite} />
        </div>

        <div className="flex items-center gap-2 flex-wrap text-xs text-muted-foreground">
          {data.tag && (
            <Badge variant="secondary" className="gap-1 text-[10px]">
              <TagIcon className="h-3 w-3" />
              {data.tag}
            </Badge>
          )}
          <span className="flex items-center gap-1">
            <Layers className="h-3 w-3" />
            {data.itemsCount} ite{data.itemsCount === 1 ? 'm' : 'ns'}
          </span>
        </div>

        <div className="flex items-end justify-between pt-2 border-t border-border/40">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Total</p>
            <p className="text-lg font-bold text-primary">{formatCurrency(data.totalPrice)}</p>
          </div>

          <div className="flex items-center gap-1">
            <KitFooterActions variant={variant} onEdit={onEdit} onDuplicate={onDuplicate} onDelete={onDelete} onArchive={onArchive} onUseTemplate={onUseTemplate} isBusy={isBusy} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
