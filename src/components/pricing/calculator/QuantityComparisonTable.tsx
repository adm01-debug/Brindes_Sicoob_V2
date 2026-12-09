/**
 * QuantityComparisonTable — Compare prices across quantities and techniques.
 */
import { useMemo, useCallback } from 'react';
import { useCustomizationPricing } from '@/hooks/useTecnicasUnificadas';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Calculator, Trophy } from 'lucide-react';
import { cn } from '@/lib/utils';
import { type CalcProduct, type SelectedTechniqueConfig, availableSizes, formatCurrency, formatNumber } from './types';

interface Props {
  product: CalcProduct;
  selectedConfigs: SelectedTechniqueConfig[];
  quantities: number[];
}

type PricingCalc = NonNullable<ReturnType<ReturnType<typeof useCustomizationPricing>["calculatePrice"]>>;

/**
 * Tecnica sem tabela de preco por cor nao suporta a configuracao pedida: inventar
 * um acrescimo de 10% por cor apresentaria preco que a fabrica nao pratica.
 * FE-120: sem preco de venda valido o produto nao entra no total — antes o valor
 * virava 0 e a tabela apresentava a gravacao pura como total final.
 */
function supportsColorConfig(
  config: SelectedTechniqueConfig,
  techMeta?: { priceByColor?: unknown },
): boolean {
  return config.colors <= 1 || Boolean(techMeta?.priceByColor);
}

function buildQuoteRow({
  config,
  quantity,
  calc,
  product,
}: {
  config: SelectedTechniqueConfig;
  quantity: number;
  calc: PricingCalc | null;
  product: CalcProduct;
}) {
  const { colors, sizeModifier } = config;
  if (!calc) return null;

  let modifiedUnitPrice = calc.unitPrice;
  if (colors > 1) modifiedUnitPrice *= 1 + (colors - 1) * 0.1;
  modifiedUnitPrice *= sizeModifier;

  const customizationTotal =
    modifiedUnitPrice * quantity + calc.setupPrice + (calc.handlingPrice ?? 0);
  const productTotal = product.priceAvailable === false ? null : product.price * quantity;
  const grandTotal = productTotal === null ? null : productTotal + customizationTotal;
  return {
    unitPrice: modifiedUnitPrice,
    customizationTotal,
    productTotal,
    grandTotal,
    unitTotal: grandTotal === null ? null : grandTotal / quantity,
    slaDays: calc.slaDays,
  };
}

export function QuantityComparisonTable({ product, selectedConfigs, quantities }: Props) {
  const { techniques, calculatePrice } = useCustomizationPricing();

  const calculateForConfig = useCallback((config: SelectedTechniqueConfig, quantity: number) => {
    const techMeta = techniques?.find(t => t.code === config.technique.techniqueCode);
    // Recusa antes de calcular: nao se aplica preco a configuracao que a tecnica nao suporta.
    if (!supportsColorConfig(config, techMeta)) return null;
    const calc = calculatePrice(config.technique.techniqueCode, quantity);
    return buildQuoteRow({ config, quantity, calc, product });
  }, [techniques, calculatePrice, product]);

  const bestPricePerConfig = useMemo(() => {
    const map = new Map<string, number>();
    selectedConfigs.forEach(config => {
      let bestQty = -1, bestUnit = Infinity;
      quantities.forEach(qty => {
        const result = calculateForConfig(config, qty);
        if (result && result.unitTotal !== null && result.unitTotal < bestUnit) { bestUnit = result.unitTotal; bestQty = qty; }
      });
      if (bestQty > 0) map.set(config.technique.id, bestQty);
    });
    return map;
  }, [selectedConfigs, quantities, calculateForConfig]);

  // Total combinado: o produto entra UMA vez (a mesma peca recebe todas as tecnicas).
  const combinedByQuantity = useMemo(() => {
    const map = new Map<number, { unit: number | null; total: number | null }>();
    if (product.priceAvailable === false) {
      quantities.forEach((qty) => map.set(qty, { unit: null, total: null }));
      return map;
    }
    quantities.forEach((qty) => {
      const results = selectedConfigs.map((config) => calculateForConfig(config, qty));
      if (results.some((result) => result === null || result.grandTotal === null)) {
        map.set(qty, { unit: null, total: null });
        return;
      }
      const customization = results.reduce((sum, result) => sum + (result?.customizationTotal ?? 0), 0);
      const total = product.price * qty + customization;
      map.set(qty, { unit: total / qty, total });
    });
    return map;
  }, [selectedConfigs, quantities, calculateForConfig, product.price, product.priceAvailable]);

  if (selectedConfigs.length === 0) return <div className="text-center py-8 text-muted-foreground"><Calculator className="w-8 h-8 mx-auto mb-2 opacity-50" /><p>Selecione técnicas para ver a comparação de preços</p></div>;

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="min-w-[150px]">Técnica</TableHead>
              {quantities.map(qty => <TableHead key={qty} className="text-center min-w-[100px]">{formatNumber(qty)} un</TableHead>)}
            </TableRow>
          </TableHeader>
          <TableBody>
            {selectedConfigs.map((config) => (
              <TableRow key={config.technique.id}>
                <TableCell>
                  <div><p className="font-medium text-sm">{config.technique.techniqueName}</p><p className="text-xs text-muted-foreground">{config.colors} cor{config.colors > 1 ? 'es' : ''} • {availableSizes.find(s => s.value === config.sizeOption)?.label.split(' ')[0]}</p></div>
                </TableCell>
                {quantities.map(qty => {
                  const result = calculateForConfig(config, qty);
                  const isBest = bestPricePerConfig.get(config.technique.id) === qty;
                  if (!result) return <TableCell key={qty} className="text-center text-xs text-muted-foreground">N/D</TableCell>;
                  if (result.unitTotal === null || result.grandTotal === null) {
                    return <TableCell key={qty} className="text-center text-xs text-muted-foreground">Sem preço de produto</TableCell>;
                  }
                  return (
                    <TableCell key={qty} className={cn("text-center relative", isBest && "bg-success/10 border border-success/30 rounded-lg")}>
                      {isBest && <Trophy className="w-3 h-3 text-success absolute top-1 right-1" />}
                      <div className="space-y-1"><p className={cn("font-bold text-sm", isBest ? "text-success" : "text-primary")}>{formatCurrency(result.unitTotal)}</p><p className="text-xs text-muted-foreground">Total: {formatCurrency(result.grandTotal)}</p></div>
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
            <TableRow className="bg-primary/5">
              <TableCell><div><p className="font-medium text-sm">Produto + técnicas</p><p className="text-xs text-muted-foreground">Total combinado</p></div></TableCell>
              {quantities.map(qty => {
                const combined = combinedByQuantity.get(qty);
                const testId = quantities.length === 1 ? "combined-techniques-total" : `combined-techniques-total-${qty}`;
                return (
                  <TableCell key={qty} className="text-center" data-testid={testId}>
                    {combined && combined.unit !== null && combined.total !== null
                      ? <div className="space-y-1"><p className="font-bold text-sm text-primary">{formatCurrency(combined.unit)}/un</p><p className="text-xs text-muted-foreground">Total: {formatCurrency(combined.total)}</p></div>
                      : <p className="text-xs text-muted-foreground">N/D</p>}
                  </TableCell>
                );
              })}
            </TableRow>
            <TableRow className="bg-muted/30">
              <TableCell><div><p className="font-medium text-sm">Apenas Produto</p><p className="text-xs text-muted-foreground">Sem gravação</p></div></TableCell>
              {quantities.map(qty => (
                <TableCell key={qty} className="text-center">
                  {product.priceAvailable === false
                    ? <p className="text-xs text-muted-foreground">Sem preço</p>
                    : <div className="space-y-1"><p className="font-bold text-sm">{formatCurrency(product.price)}</p><p className="text-xs text-muted-foreground">Total: {formatCurrency(product.price * qty)}</p></div>}
                </TableCell>
              ))}
            </TableRow>
          </TableBody>
        </Table>
      </div>
      <div className="text-xs text-muted-foreground p-3 bg-muted/50 rounded-lg">
        <p className="font-medium mb-1">Valores incluem:</p>
        {product.priceAvailable === false
          ? <p className="text-destructive font-medium">Este produto não tem preço de venda cadastrado: os totais mostram apenas o custo de gravação.</p>
          : <ul className="list-disc list-inside space-y-0.5"><li>Preço do produto ({formatCurrency(product.price)}/un)</li><li>Custo de gravação por unidade</li><li>Custo de setup (quando aplicável)</li><li>Manuseio por técnica</li></ul>}
      </div>
    </div>
  );
}
