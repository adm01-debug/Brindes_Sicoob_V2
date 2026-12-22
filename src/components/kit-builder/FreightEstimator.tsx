/**
 * Freight Estimator
 * Estimativa de frete por peso e por destino (UF).
 * A tabela base usa SP Capital como referencia; cada UF aplica fator de distancia.
 */

import { useEffect, useState } from 'react';
import { Truck, AlertCircle, Info } from 'lucide-react';
import { fetchCarriersForUf, cotarFreteNoEspelho, type CarrierOption, type CotacaoTransportadora } from '@/lib/carriers-for-destination';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { formatCurrency } from '@/lib/kit-builder';
import { toast } from 'sonner';
import { useFreightTable } from '@/hooks/useFreightTable';
import {
  FREIGHT_METHODS,
  FREIGHT_METHOD_LABELS,
  FREIGHT_REFERENCE_UF,
  UF_OPTIONS,
  estimateFreight,
  type FreightMethod,
  type FreightQuote,
} from '@/lib/freight-estimate';

interface FreightEstimatorProps {
  totalWeightGrams: number;
  kitQuantity: number;
  /** UF de destino. Vazio = calcula pela referencia SP Capital. */
  uf?: string | null;
  onUfChange?: (uf: string) => void;
  /**
   * PLB-09: devolve ao orçamento a cotação escolhida. `null` quando não há
   * valor confiável (sem tarifa real e sem destino informado).
   */
  onCotacao?: (cotacao: FreightQuote | null) => void;
}

/**
 * Só entrega ao orçamento um número que o documento pode sustentar: a tarifa
 * real do espelho quando existe, ou a referência interna quando há destino
 * informado. Sem destino, a referência SP não é repassada.
 */
function destinoParaOrcamento(
  temDestino: boolean,
  cotacoes: CotacaoTransportadora[],
  quote: FreightQuote,
  kitQuantity: number,
): FreightQuote | null {
  return temDestino ? cotacaoParaOrcamento(cotacoes, quote, kitQuantity) : null;
}

/** Botão/aviso que leva a cotação do montador ao orçamento (PLB-09). */
function FreightBudgetAction({ cotacao, onAplicar }: { cotacao: FreightQuote | null; onAplicar: () => void }) {
  if (!cotacao) {
    return (
      <p className="text-[11px] text-muted-foreground text-center">
        Informe o destino para levar o frete ao orçamento.
      </p>
    );
  }
  return (
    <Button type="button" className="w-full" size="sm" onClick={onAplicar}>
      Usar {formatCurrency(cotacao.total)} no orçamento
    </Button>
  );
}

export function cotacaoParaOrcamento(
  cotacoes: CotacaoTransportadora[],
  quote: FreightQuote,
  kitQuantity: number,
): FreightQuote | null {
  const tarifaReal = cotacoes[0];
  if (tarifaReal && Number.isFinite(tarifaReal.total) && tarifaReal.total > 0) {
    return {
      ...quote,
      total: tarifaReal.total,
      perUnit: tarifaReal.total / Math.max(1, kitQuantity),
      assumedReference: false,
    };
  }
  return quote.assumedReference ? null : quote;
}

const NO_DESTINATION = '__referencia__';

function FreightSelectors({ uf, method, onUf, onMethod }: { uf: string; method: FreightMethod; onUf: (value: string) => void; onMethod: (method: FreightMethod) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <div className="space-y-1">
        <Label className="text-xs" htmlFor="freight-destination">Destino (UF)</Label>
        <Select value={uf || NO_DESTINATION} onValueChange={onUf}>
          <SelectTrigger id="freight-destination" className="h-9">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_DESTINATION}>Usar referencia {FREIGHT_REFERENCE_UF}</SelectItem>
            {UF_OPTIONS.map((option) => (
              <SelectItem key={option} value={option}>{option}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <Label className="text-xs" htmlFor="freight-method">Modalidade</Label>
        <Select value={method} onValueChange={(value) => onMethod(value as FreightMethod)}>
          <SelectTrigger id="freight-method" className="h-9">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FREIGHT_METHODS.map((option) => (
              <SelectItem key={option} value={option}>{FREIGHT_METHOD_LABELS[option]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

/** Cotacao real pelas tarifas do espelho (PLB-09). Vazio = nenhuma tarifa cadastrada. */
function RealTariffQuotes({ cotacoes, uf }: { cotacoes: CotacaoTransportadora[]; uf: string }) {
  const [expandido, setExpandido] = useState(false);
  if (cotacoes.length === 0) return null;
  const visiveis = expandido ? cotacoes : cotacoes.slice(0, 3);
  const melhor = cotacoes[0];
  return (
    <div className="rounded-lg border border-sicoob-green/30 bg-sicoob-green/5 p-2.5 space-y-1.5">
      <p className="text-[11px] font-medium text-foreground">
        Cotacao real para {uf} - melhor: {melhor?.nome} {formatCurrency(melhor?.total ?? 0)}
      </p>
      <div className="space-y-1">
        {visiveis.map((cotacao) => (
          <div key={cotacao.id} className="flex items-center justify-between text-[11px]">
            <span className="text-muted-foreground truncate pr-2">{cotacao.nome}</span>
            <span className="font-semibold text-foreground">{formatCurrency(cotacao.total)}</span>
          </div>
        ))}
      </div>
      {cotacoes.length > 3 ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-6 px-1 text-[10px] text-muted-foreground"
          onClick={() => setExpandido((valor) => !valor)}
        >
          {expandido ? "Ver menos" : `Ver todas (${cotacoes.length})`}
        </Button>
      ) : null}
    </div>
  );
}

function FreightResult({ quote, method }: { quote: FreightQuote; method: FreightMethod }) {  return (
    <>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-secondary/50 p-2">
          <p className="text-[11px] text-muted-foreground">Peso Total</p>
          <p className="font-bold text-sm">{quote.totalWeightKg.toFixed(1)}kg</p>
        </div>
        <div className="rounded-lg bg-secondary/50 p-2">
          <p className="text-[11px] text-muted-foreground">{FREIGHT_METHOD_LABELS[method]}</p>
          <p className="font-bold text-sm text-primary">{formatCurrency(quote.total)}</p>
        </div>
        <div className="rounded-lg bg-primary/10 p-2">
          <p className="text-[11px] text-muted-foreground">Por Kit</p>
          <p className="font-bold text-sm text-primary">{formatCurrency(quote.perUnit)}</p>
        </div>
      </div>
      <div className="flex items-center gap-1.5 justify-center">
        <Badge variant="outline" className="text-[10px] gap-1 text-muted-foreground font-normal">
          <AlertCircle className="h-2.5 w-2.5" />
          {quote.assumedReference
            ? `Estimado pela referencia ${FREIGHT_REFERENCE_UF} - informe o destino para ajustar`
            : `Estimado para ${quote.uf} - consulte transportadora para cotacao exata`}
        </Badge>
      </div>
    </>
  );
}

/** Lista as transportadoras do espelho local que atendem a UF de destino. */
function DestinationCarriers({ uf }: { uf: string }) {
  const [carriers, setCarriers] = useState<CarrierOption[]>([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!uf) {
      setCarriers([]);
      return;
    }
    let cancelado = false;
    setLoading(true);
    fetchCarriersForUf(uf)
      .then(({ carriers: opcoes }) => {
        if (!cancelado) setCarriers(opcoes);
      })
      .finally(() => {
        if (!cancelado) setLoading(false);
      });
    return () => {
      cancelado = true;
    };
  }, [uf]);

  if (!uf || loading || carriers.length === 0) return null;

  return (
    <div className="rounded-lg border border-border/60 p-2.5 space-y-1.5">
      <p className="text-[11px] text-muted-foreground">
        Transportadoras que atendem {uf}
      </p>
      <div className="flex flex-wrap gap-1">
        {carriers.map((carrier) => (
          <Badge key={carrier.id} variant={carrier.homologada ? 'default' : 'outline'} className="text-[10px] font-normal">
            {carrier.nome}
          </Badge>
        ))}
      </div>
    </div>
  );
}

export function FreightEstimator({ totalWeightGrams, kitQuantity, uf, onUfChange, onCotacao }: FreightEstimatorProps) {
  const [method, setMethod] = useState<FreightMethod>('transportadora');
  const [internalUf, setInternalUf] = useState<string>('');
  const destinationUf = uf !== undefined ? (uf ?? '') : internalUf;

  const handleUfChange = (value: string) => {
    const next = value === NO_DESTINATION ? '' : value;
    if (onUfChange) onUfChange(next);
    else setInternalUf(next);
  };

  const totalWeightKg = (totalWeightGrams * kitQuantity) / 1000;
  // PLB-09: tabela de referencia ajustavel pela administracao
  // (`system_settings.freight_table`); sem configuracao salva, usa a interna.
  const { data: freightTable } = useFreightTable();
  const quote = estimateFreight({
    method,
    totalWeightKg,
    quantity: kitQuantity,
    uf: destinationUf,
    bands: freightTable?.[method],
  });

  // PLB-09: tarifa real do espelho manda; sem tarifa cadastrada, a UI avisa
  // que o numero da tabela interna e apenas referencia.
  const [cotacoes, setCotacoes] = useState<CotacaoTransportadora[]>([]);
  const [consultandoTarifa, setConsultandoTarifa] = useState(false);
  useEffect(() => {
    if (!destinationUf) {
      setCotacoes([]);
      return;
    }
    let cancelado = false;
    setConsultandoTarifa(true);
    cotarFreteNoEspelho(totalWeightKg, destinationUf)
      .then(({ cotacoes: resultado }) => {
        if (!cancelado) setCotacoes(resultado);
      })
      .finally(() => {
        if (!cancelado) setConsultandoTarifa(false);
      });
    return () => {
      cancelado = true;
    };
  }, [destinationUf, totalWeightKg]);

  // PLB-09: sem callback, o orçamento não tem como saber que existe estimativa
  // para este kit.
  const temDestino = Boolean(destinationUf);
  const cotacaoAtual = destinoParaOrcamento(temDestino, cotacoes, quote, kitQuantity);
  useEffect(() => {
    if (!onCotacao) return;
    onCotacao(destinoParaOrcamento(temDestino, cotacoes, quote, kitQuantity));
  }, [onCotacao, temDestino, cotacoes, quote, kitQuantity]);

  const aplicarNoOrcamento = () => {
    if (!onCotacao || !cotacaoAtual) return;
    onCotacao(cotacaoAtual);
    toast.success('Frete aplicado ao orçamento.', {
      description: `${formatCurrency(cotacaoAtual.total)} para ${cotacaoAtual.uf ?? FREIGHT_REFERENCE_UF}.`,
    });
  };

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
              <TooltipContent className="max-w-[280px]">
                <p className="text-xs">
                  Tabela base com referencia {FREIGHT_REFERENCE_UF} Capital, ajustada por fator de distancia da UF de destino.
                  {quote.assumedReference && ' Sem destino informado, o valor usa a referencia SP.'} Para cotacao exata, consulte a transportadora com o CEP.
                </p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {totalWeightGrams === 0 && (
          <div className="flex items-center gap-2 text-xs text-warning bg-warning/10 border border-warning/20 rounded-lg p-2.5">
            <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />
            <span>Peso dos itens nao informado. Estimativa pode ser imprecisa.</span>
          </div>
        )}
        <FreightSelectors uf={destinationUf} method={method} onUf={handleUfChange} onMethod={setMethod} />
        <RealTariffQuotes cotacoes={cotacoes} uf={destinationUf} />
        <FreightResult quote={quote} method={method} />
        {destinationUf && !consultandoTarifa && cotacoes.length === 0 ? (
          <p className="text-[11px] text-muted-foreground text-center">
            Nenhuma transportadora com tarifa cadastrada para {destinationUf}. O valor abaixo e referencia interna, nao cotacao.
          </p>
        ) : null}
        <DestinationCarriers uf={destinationUf} />
        {onCotacao ? (
          <FreightBudgetAction cotacao={cotacaoAtual} onAplicar={aplicarNoOrcamento} />
        ) : null}
      </CardContent>
    </Card>
  );
}
