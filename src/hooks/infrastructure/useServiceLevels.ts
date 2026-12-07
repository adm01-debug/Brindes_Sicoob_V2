import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/**
 * SLIs medidos (DOC-33) — lê `telemetry_events` e devolve o p75/p95 real de cada
 * métrica do Web Vitals, em vez de manter o número do `docs/SLO.md` sem checagem.
 *
 * Limites de avaliação seguem o Web Vitals do Google (p75 "bom"):
 * LCP ≤ 2500ms, INP ≤ 200ms, CLS ≤ 0.1, TTFB ≤ 800ms.
 */
export const SLO_LIMITS = {
  LCP: { good: 2500, unit: 'ms' },
  INP: { good: 200, unit: 'ms' },
  CLS: { good: 0.1, unit: '' },
  TTFB: { good: 800, unit: 'ms' },
} as const;

export type VitalsMetricName = keyof typeof SLO_LIMITS;

export interface SlosMetric {
  metric: VitalsMetricName;
  samples: number;
  p75: number | null;
  p95: number | null;
  /** 'sem_dados' quando não há amostra suficiente para afirmar nada. */
  status: 'bom' | 'atencao' | 'sem_dados';
}

export interface SlosResult {
  metrics: SlosMetric[];
  samples: number;
  windowDays: number;
  lastSampleAt: string | null;
}

/** Mínimo de amostras para o p75 valer como veredito. */
export const MIN_SAMPLES = 10;

export function percentile(sorted: number[], p: number): number | null {
  if (sorted.length === 0) return null;
  const index = (sorted.length - 1) * p;
  const lower = Math.min(Math.floor(index), sorted.length - 1);
  const upper = Math.min(Math.ceil(index), sorted.length - 1);
  const base = sorted[lower] as number;
  const top = sorted[upper] as number;
  if (lower === upper) return base;
  return base + (top - base) * (index - lower);
}

export function evaluateMetric(
  metric: VitalsMetricName,
  values: number[],
): SlosMetric {
  const sorted = [...values].sort((a, b) => a - b);
  const p75 = percentile(sorted, 0.75);
  const p95 = percentile(sorted, 0.95);
  const status: SlosMetric['status'] =
    sorted.length < MIN_SAMPLES ? 'sem_dados' : p75 !== null && p75 <= SLO_LIMITS[metric].good ? 'bom' : 'atencao';
  return {
    metric,
    samples: sorted.length,
    p75: p75 === null ? null : Number(p75.toFixed(metric === 'CLS' ? 3 : 0)),
    p95: p95 === null ? null : Number(p95.toFixed(metric === 'CLS' ? 3 : 0)),
    status,
  };
}

interface VitalsRow {
  metadata: unknown;
  created_at: string;
}

type VitalsBuckets = Record<VitalsMetricName, number[]>;

function toNumber(raw: unknown): number {
  if (typeof raw === 'number') return raw;
  if (typeof raw === 'string') return Number(raw);
  return NaN;
}

/** Lê (métrica, valor) de uma linha de telemetria; null quando não é Web Vitals. */
function readVital(row: VitalsRow): { name: VitalsMetricName; value: number } | null {
  const meta = typeof row.metadata === 'object' && row.metadata !== null
    ? (row.metadata as Record<string, unknown>)
    : {};
  const name = (typeof meta.name === 'string' ? meta.name.toUpperCase() : '') as VitalsMetricName;
  if (!(name in SLO_LIMITS)) return null;
  const value = toNumber(meta.value);
  return Number.isFinite(value) ? { name, value } : null;
}

export function buildSlos(rows: VitalsRow[], windowDays: number): SlosResult {
  const buckets: VitalsBuckets = { LCP: [], INP: [], CLS: [], TTFB: [] };
  let lastSampleAt: string | null = null;

  for (const row of rows) {
    const vital = readVital(row);
    if (!vital) continue;
    buckets[vital.name].push(vital.value);
    if (!lastSampleAt || row.created_at > lastSampleAt) lastSampleAt = row.created_at;
  }

  const metrics = (Object.keys(buckets) as VitalsMetricName[]).map((m) => evaluateMetric(m, buckets[m]));
  return {
    metrics,
    samples: metrics.reduce((sum, m) => sum + m.samples, 0),
    windowDays,
    lastSampleAt,
  };
}

export const SLOS_WINDOW_DAYS = 30;
export const SLOS_ROW_LIMIT = 5000;

export async function fetchSlos(): Promise<SlosResult> {
  const since = new Date(Date.now() - SLOS_WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from('telemetry_events')
    .select('metadata, created_at')
    .eq('event_type', 'web_vitals')
    .gte('created_at', since)
    .order('created_at', { ascending: false })
    .limit(SLOS_ROW_LIMIT);

  if (error) throw error;
  return buildSlos((data ?? []) as VitalsRow[], SLOS_WINDOW_DAYS);
}

export function useServiceLevels() {
  return useQuery({
    queryKey: ['service-levels', SLOS_WINDOW_DAYS],
    queryFn: fetchSlos,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}
