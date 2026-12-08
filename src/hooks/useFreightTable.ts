/**
 * Tabela de frete configurável (PLB-09).
 *
 * Lê a chave `freight_table` de `system_settings`. Sem configuração salva,
 * devolve a tabela interna de referência (SP Capital) — mesmo comportamento
 * anterior ao PLB-09, agora ajustável pela administração sem deploy.
 */

import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export type FreightMethod = 'sedex' | 'pac' | 'transportadora';

export interface FreightBand {
  maxKg: number;
  price: number;
}

export type FreightTable = Record<FreightMethod, FreightBand[]>;

export const FREIGHT_SETTINGS_KEY = 'freight_table';

export const DEFAULT_FREIGHT_TABLE: FreightTable = {
  sedex: [
    { maxKg: 1, price: 22.5 },
    { maxKg: 5, price: 35.0 },
    { maxKg: 10, price: 55.0 },
    { maxKg: 30, price: 95.0 },
    { maxKg: Number.POSITIVE_INFINITY, price: 150.0 },
  ],
  pac: [
    { maxKg: 1, price: 15.0 },
    { maxKg: 5, price: 22.0 },
    { maxKg: 10, price: 35.0 },
    { maxKg: 30, price: 60.0 },
    { maxKg: Number.POSITIVE_INFINITY, price: 95.0 },
  ],
  transportadora: [
    { maxKg: 5, price: 18.0 },
    { maxKg: 10, price: 28.0 },
    { maxKg: 30, price: 45.0 },
    { maxKg: 100, price: 80.0 },
    { maxKg: Number.POSITIVE_INFINITY, price: 120.0 },
  ],
};

const METHODS: FreightMethod[] = ['sedex', 'pac', 'transportadora'];

/** `Infinity` não sobrevive a JSON; a última faixa aceita `null` no `maxKg`. */
function serialize(table: FreightTable) {
  const out: Record<string, { maxKg: number | null; price: number }[]> = {};
  for (const method of METHODS) {
    out[method] = table[method].map((band) => ({
      maxKg: Number.isFinite(band.maxKg) ? band.maxKg : null,
      price: band.price,
    }));
  }
  return out;
}

function isValidBands(value: unknown): value is FreightBand[] {
  if (!Array.isArray(value) || value.length === 0) return false;
  return value.every(
    (band) =>
      band &&
      typeof band === 'object' &&
      typeof (band as FreightBand).price === 'number' &&
      Number.isFinite((band as FreightBand).price) &&
      (band as FreightBand).price >= 0 &&
      (typeof (band as FreightBand).maxKg === 'number' || (band as FreightBand).maxKg === null),
  );
}

/** Aceita só o que é utilizável; modalidade inválida cai na tabela interna. */
export function parseFreightTable(raw: unknown): FreightTable {
  const parsed: FreightTable = {
    sedex: [...DEFAULT_FREIGHT_TABLE.sedex],
    pac: [...DEFAULT_FREIGHT_TABLE.pac],
    transportadora: [...DEFAULT_FREIGHT_TABLE.transportadora],
  };
  if (!raw || typeof raw !== 'object') return parsed;

  for (const method of METHODS) {
    const value = (raw as Record<string, unknown>)[method];
    if (!isValidBands(value)) continue;
    const bands = value
      .map((band) => ({
        maxKg: band.maxKg === null ? Number.POSITIVE_INFINITY : band.maxKg,
        price: band.price,
      }))
      .sort((a, b) => a.maxKg - b.maxKg);
    // Garantir teto: sem faixa aberta, a última vira o teto.
    const last = bands[bands.length - 1];
    if (last && Number.isFinite(last.maxKg)) {
      last.maxKg = Number.POSITIVE_INFINITY;
    }
    parsed[method] = bands;
  }
  return parsed;
}

export function priceForWeight(bands: FreightBand[], weightKg: number): number {
  return bands.find((band) => weightKg <= band.maxKg)?.price ?? bands[bands.length - 1]?.price ?? 0;
}

export function useFreightTable() {
  return useQuery({
    queryKey: ['system-settings', FREIGHT_SETTINGS_KEY],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('system_settings')
        .select('value')
        .eq('key', FREIGHT_SETTINGS_KEY)
        .maybeSingle();
      if (error) throw error;
      return parseFreightTable(data?.value);
    },
    staleTime: 5 * 60 * 1000,
  });
}

export { serialize as serializeFreightTable };