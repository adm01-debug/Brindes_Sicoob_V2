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

/** Faixa de peso de uma tabela de frete configurada pela administracao. */
export interface FreightBandConfig {
  maxKg: number;
  price: number;
}

/**
 * Preco base por peso (independente de destino).
 * `bands` vem da tabela configurada em `system_settings.freight_table`
 * (`useFreightTable`); sem ela, vale a tabela interna de referencia.
 */
export function baseFreightPrice(
  method: FreightMethod,
  totalWeightKg: number,
  bands?: ReadonlyArray<FreightBandConfig>,
): number {
  const table = bands && bands.length > 0 ? bands : (WEIGHT_BANDS[method] ?? WEIGHT_BANDS.transportadora);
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

// ---------------------------------------------------------------------------
// PLB-09 / FE-111 / DOC-08: tarifa real por destino.
// O espelho do Singu traz `tabela_frete` e `prazo_por_trecho` por transportadora.
// Quando existe tarifa valida, ela manda; a tabela interna so entra como
// fallback declarado (a UI avisa que o numero e referencia, nao cotacao).
// ---------------------------------------------------------------------------

export interface FaixaTarifa {
  peso_min_kg?: number;
  peso_max_kg?: number;
  valor?: number;
  valor_por_kg?: number;
  valor_minimo?: number;
}

export interface TabelaFrete {
  faixas?: FaixaTarifa[];
  fator_uf?: Record<string, number>;
  valor_por_kg?: number;
  valor_minimo?: number;
}

export interface CotacaoPorTarifa {
  total: number;
  faixa: FaixaTarifa | null;
}

function numeroOuNull(valor: unknown): number | null {
  const n = typeof valor === 'number' ? valor : Number(valor);
  return Number.isFinite(n) ? n : null;
}

/** Interpreta o jsonb `tabela_frete` do espelho; devolve null quando nao ha tarifa util. */
export function normalizarTabelaFrete(bruto: unknown): TabelaFrete | null {
  const valor = typeof bruto === 'string' ? safeJson(bruto) : bruto;
  if (!valor || typeof valor !== 'object') return null;
  const tabela = valor as TabelaFrete;
  const temFaixas = Array.isArray(tabela.faixas) && tabela.faixas.length > 0;
  const temPorKg = numeroOuNull(tabela.valor_por_kg) !== null;
  if (!temFaixas && !temPorKg) return null;
  return tabela;
}

function safeJson(texto: string): unknown {
  try {
    return JSON.parse(texto);
  } catch {
    return null;
  }
}

function faixaAplicavel(faixas: FaixaTarifa[], pesoKg: number): FaixaTarifa | null {
  const dentro = faixas.find((faixa) => {
    const min = numeroOuNull(faixa.peso_min_kg) ?? 0;
    const max = numeroOuNull(faixa.peso_max_kg);
    return pesoKg >= min && (max === null || pesoKg <= max);
  });
  if (dentro) return dentro;
  let maior: FaixaTarifa | null = null;
  for (const faixa of faixas) {
    const max = numeroOuNull(faixa.peso_max_kg);
    if (max === null) return faixa;
    if (maior === null || max > (numeroOuNull(maior.peso_max_kg) ?? 0)) maior = faixa;
  }
  return maior;
}

function valorFaixa(tabela: TabelaFrete, faixa: FaixaTarifa | null, peso: number): number {
  const fixo = numeroOuNull(faixa?.valor) ?? 0;
  const porKg = numeroOuNull(faixa?.valor_por_kg) ?? numeroOuNull(tabela.valor_por_kg) ?? 0;
  const minimo = numeroOuNull(faixa?.valor_minimo) ?? numeroOuNull(tabela.valor_minimo) ?? 0;
  return Math.max(fixo + porKg * peso, minimo);
}

function fatorDaUf(tabela: TabelaFrete, uf?: string | null): number {
  const chaveUf = (uf ?? '').trim().toUpperCase();
  if (!chaveUf) return 1;
  return numeroOuNull(tabela.fator_uf?.[chaveUf]) ?? 1;
}

/** Cota pelo peso na tarifa da transportadora para a UF de destino. */
export function cotarPorTarifa(
  tabela: TabelaFrete,
  totalWeightKg: number,
  uf?: string | null,
): CotacaoPorTarifa | null {
  const peso = Math.max(totalWeightKg, 0);
  const faixas = Array.isArray(tabela.faixas) ? tabela.faixas : [];
  const faixa = faixas.length > 0 ? faixaAplicavel(faixas, peso) : null;
  const base = valorFaixa(tabela, faixa, peso);
  if (base <= 0) return null;
  return { total: roundCurrency(base * fatorDaUf(tabela, uf)), faixa };
}

export function estimateFreight(params: {
  method: FreightMethod;
  totalWeightKg: number;
  quantity: number;
  uf?: string | null;
  /** Tabela configurada pela administracao; ausente = referencia interna. */
  bands?: ReadonlyArray<FreightBandConfig>;
}): FreightQuote {
  const { method, totalWeightKg, quantity, uf, bands } = params;
  const safeQuantity = quantity > 0 ? quantity : 1;
  const normalizedUf = (uf ?? '').trim().toUpperCase() || undefined;
  const base = baseFreightPrice(method, Math.max(totalWeightKg, 0), bands);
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
