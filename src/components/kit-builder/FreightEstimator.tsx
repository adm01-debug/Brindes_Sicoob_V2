/**
 * Freight Estimator
 * Estimates shipping cost based on total weight
 * Tabela configurável em system_settings (chave `freight_table`); sem configuração usa a interna
 */

import { useState } from 'react';
import { Truck, AlertCircle, Info } from 'lucide-react';
import { priceForWeight, useFreightTable, type FreightMethod } from '@/hooks/useFreightTable';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { formatCurrency } from '@/lib/kit-builder';

interface FreightEstimatorProps {
  totalWeightGrams: number;
  kitQuantity: number;
}

const METHOD_LABELS: Record<string, string> = {
  sedex: 'SEDEX',
  pac: 'PAC',
  transportadora: 'Transportadora',
};

export function FreightEstimator({ totalWeightGrams, kitQuantity }: FreightEstimatorProps) {
  const [method, setMethod] = useState<FreightMethod>('transportadora');
  const { data: freightTable, isLoading: loadingTable, isError: tableError } = useFreightTable();

  const totalWeightKg = (totalWeightGrams * kitQuantity) / 1000;
  const perShipmentCost = freightTable ? priceForWeight(freightTable[method], totalWeightKg) : 0;

  const noWeight = totalWeightGrams === 0;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Truck className="h-4 w-4 text-primary" />
          Estimativa de Frete
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Info className="h-3.5 w-3.5 text-muted-foreground cursor-help" />
              </TooltipTrigger>
              <TooltipContent className="max-w-[260px]">
                <p className="text-xs">Valores estimados com base em tabela interna (referência: SP Capital). Para cotação exata, consulte sua transportadora com o CEP de destino.</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {noWeight && (
          <div className="flex items-center gap-2 text-xs text-warning bg-warning/10 border border-warning/20 rounded-lg p-2.5">
            <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />
            <span>Peso dos itens não informado. Estimativa pode ser imprecisa.</span>
          </div>
        )}

        {tableError && (
          <div className="flex items-center gap-2 text-xs text-warning bg-warning/10 border border-warning/20 rounded-lg p-2.5">
            <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />
            <span>Tabela de frete configurada não pôde ser carregada. Usando valores padrão.</span>
          </div>
        )}

        <div className="space-y-1">
          <Label className="text-xs">Modalidade</Label>
          <Select value={method} onValueChange={(value) => setMethod(value as FreightMethod)}>
            <SelectTrigger className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="sedex">SEDEX</SelectItem>
              <SelectItem value="pac">PAC</SelectItem>
              <SelectItem value="transportadora">Transportadora</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg bg-secondary/50 p-2">
            <p className="text-[11px] text-muted-foreground">Peso Total</p>
            <p className="font-bold text-sm">{totalWeightKg.toFixed(1)}kg</p>
          </div>
          <div className="rounded-lg bg-secondary/50 p-2">
            <p className="text-[11px] text-muted-foreground">{METHOD_LABELS[method]}</p>
            <p className="font-bold text-sm text-primary">{loadingTable ? '...' : formatCurrency(perShipmentCost)}</p>
          </div>
          <div className="rounded-lg bg-primary/10 p-2">
            <p className="text-[11px] text-muted-foreground">Por Kit</p>
            <p className="font-bold text-sm text-primary">{loadingTable ? '...' : formatCurrency(perShipmentCost / kitQuantity)}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 justify-center">
          <Badge variant="outline" className="text-[10px] gap-1 text-muted-foreground font-normal">
            <AlertCircle className="h-2.5 w-2.5" />
            Valores estimados — consulte transportadora para cotação exata
          </Badge>
        </div>
      </CardContent>
    </Card>
  );
}
