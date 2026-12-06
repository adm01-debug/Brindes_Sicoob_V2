/**
 * Estimativa de frete por destino.
 *
 * A tabela base usa SP Capital como referencia; cada regiao tem um fator de
 * distancia aplicado sobre ela. Sem estado informado, o calculo assume SP
 * Capital e sinaliza a suposicao na interface.
 */

export type FreightMethod = 'sedex' | 'pac' | 'transportadora';

export const FREIGHT_METHOD_LABELS: Record<FreightMethod, string> = {
  sedex: 'SEDEX',
  pac: 'PAC',
  transportadora: 'Transportadora',
};

export const FREIGHT_METHODS: FreightMethod[] = ['transportadora', 'sedex', 'pac'];

const WEIGHT_BANDS: Record<FreightMethod, Array<{ maxKg: number; price: number }>> = {
  sedex: [
    { maxKg: 1, price: 22.5 },
    { maxKg: 5, price: 35 },
    { maxKg: 10, price: 55 },
    { maxKg: 30, price: 95 },
    { maxKg: Infinity, price: 150 },
  ],
  pac: [
    { maxKg: 1, price: 15 },
    { maxKg: 5, price: 22 },
    { maxKg: 10, price: 35 },
    { maxKg: 30, price: 60 },
    { maxKg: Infinity, price: 95 },
  ],
  transportadora: [
    { maxKg: 5, price: 18 },
    { maxKg: 10, price: 28 },
    { maxKg: 30, price: 45 },
    { maxKg: 100, price: 80 },
    { maxKg: Infinity, price: 120 },
  ],
};

/** Fator sobre a tabela de SP Capital. 1 = mesma referencia. */
const REGION_FACTOR: Record<string, number> = {
  SP: 1,
  RJ: 1.12, MG: 1.12, ES: 1.12,
  PR: 1.15, SC: 1.18, RS: 1.22,
  DF: 1.25, GO: 1.28, MT: 1.35, MS: 1.3, TO: 1.35,
  BA: 1.35, SE: 1.4, AL: 1.42, PE: 1.42, PB: 1.45, RN: 1.48, CE: 1.5, PI: 1.52, MA: 1.55,
  PA: 1.6, AP: 1.65, AM: 1.7, RR: 1.75, RO: 1.65, AC: 1.75,
};

export const UF_OPTIONS = Object.keys(REGION_FACTOR);

export const FREIGHT_REFERENCE_UF = 'SP';

/** Multiplicador de distancia para a UF; desconhecida cai no maior fator. */
export function regionFactor(uf?: string | null): number {
  const key = (uf ?? '').trim().toUpperCase();
  if (!key) return 1;
  return REGION_FACTOR[key] ?? Math.max(...Object.values(REGION_FACTOR));
}

/** Preco base por peso (independente de destino). */
export function baseFreightPrice(method: FreightMethod, totalWeightKg: number): number {
  const table = WEIGHT_BANDS[method] ?? WEIGHT_BANDS.transportadora;
  const band = table.find((row) => totalWeightKg <= row.maxKg) ?? table[table.length - 1];
  return band?.price ?? 0;
}

export interface FreightQuote {
  method: FreightMethod;
  /** Peso total do envio, em kg. */
  totalWeightKg: number;
  /** Custo estimado do envio inteiro. */
  total: number;
  /** Custo por kit/unidade. */
  perUnit: number;
  /** UF usada no calculo (undefined = referencia SP). */
  uf?: string;
  /** true quando nenhum destino foi informado e a referencia SP Capital foi aplicada. */
  assumedReference: boolean;
}

export function estimateFreight(params: {
  method: FreightMethod;
  totalWeightKg: number;
  quantity: number;
  uf?: string | null;
}): FreightQuote {
  const { method, totalWeightKg, quantity, uf } = params;
  const safeQuantity = quantity > 0 ? quantity : 1;
  const normalizedUf = (uf ?? '').trim().toUpperCase() || undefined;
  const base = baseFreightPrice(method, Math.max(totalWeightKg, 0));
  const total = roundCurrency(base * regionFactor(normalizedUf));
  return {
    method,
    totalWeightKg,
    total,
    perUnit: roundCurrency(total / safeQuantity),
    uf: normalizedUf,
    assumedReference: !normalizedUf,
  };
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}
