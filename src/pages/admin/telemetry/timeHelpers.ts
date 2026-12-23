/**
 * timeHelpers — janela de tempo e formatação de rótulos da telemetria.
 *
 * Extraído de useTelemetryData.ts e TelemetryCharts.tsx para ser testável sem React.
 * Nenhuma mudança de comportamento.
 */

export function getTimeThreshold(
  timeFilter: string,
  customDateFrom?: Date,
  customDateTo?: Date
): { from: string; to: string } {
  const now = new Date();
  if (timeFilter === 'custom' && customDateFrom) {
    const from = new Date(customDateFrom);
    from.setHours(0, 0, 0, 0);
    const to = customDateTo ? new Date(customDateTo) : new Date();
    to.setHours(23, 59, 59, 999);
    return { from: from.toISOString(), to: to.toISOString() };
  }
  const msMap: Record<string, number> = { '1h': 3600000, '6h': 21600000, '24h': 86400000, '7d': 604800000 };
  const ms = msMap[timeFilter] || 86400000;
  return { from: new Date(now.getTime() - ms).toISOString(), to: now.toISOString() };
}

export function formatBucketTime(ts: number, timeFilter: string): string {
  const d = new Date(ts);
  if (timeFilter === "7d") {
    return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  }
  return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

export interface TelemetryRowLike {
  table_name?: string | null;
  rpc_name?: string | null;
  duration_ms: number;
  severity: string;
  created_at: string | Date;
}

export interface TableStatLike {
  name: string;
  count: number;
  totalMs: number;
  maxMs: number;
}

/** Ranking das tabelas/RPCs mais pesadas. Extraído de useTelemetryData.ts. */
export function rankTopOffenders(rows: TelemetryRowLike[], limit = 8): TableStatLike[] {
  const tableStats = new Map<string, { count: number; totalMs: number; maxMs: number }>();
  for (const r of rows) {
    const key = r.rpc_name || r.table_name || 'unknown';
    const prev = tableStats.get(key) || { count: 0, totalMs: 0, maxMs: 0 };
    tableStats.set(key, {
      count: prev.count + 1,
      totalMs: prev.totalMs + r.duration_ms,
      maxMs: Math.max(prev.maxMs, r.duration_ms),
    });
  }
  return [...tableStats.entries()]
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, limit)
    .map(([name, stats]) => ({ name, ...stats }));
}

export interface TimelineBucket {
  bucketKey: number;
  slow: number;
  very_slow: number;
  error: number;
  count: number;
  totalMs: number;
  maxMs: number;
}

/** Largura do balde de tempo por filtro. Extraído de TelemetryCharts.tsx. */
export function getBucketMs(timeFilter: string): number {
  return timeFilter === '1h' ? 5 * 60 * 1000
    : timeFilter === '6h' ? 30 * 60 * 1000
    : timeFilter === '24h' ? 60 * 60 * 1000
    : 6 * 60 * 60 * 1000;
}

/** Agrega as linhas em baldes de tempo ordenados. Extraído de TelemetryCharts.tsx. */
export function aggregateTimeline(rows: TelemetryRowLike[], timeFilter: string): Array<[number, TimelineBucket]> {
  const bucketMs = getBucketMs(timeFilter);
  const buckets = new Map<number, TimelineBucket>();

  for (const r of rows) {
    const ts = new Date(r.created_at).getTime();
    const bucketKey = Math.floor(ts / bucketMs) * bucketMs;
    const prev = buckets.get(bucketKey) || { bucketKey, slow: 0, very_slow: 0, error: 0, count: 0, totalMs: 0, maxMs: 0 };

    prev.count++;
    prev.totalMs += r.duration_ms;
    prev.maxMs = Math.max(prev.maxMs, r.duration_ms);
    if (r.severity === 'slow') prev.slow++;
    if (r.severity === 'very_slow') prev.very_slow++;
    if (r.severity === 'error') prev.error++;

    buckets.set(bucketKey, prev);
  }

  return [...buckets.entries()].sort((a, b) => a[0] - b[0]);
}

/** Linha do CSV de exportação. Extraída de TelemetryCharts.tsx. */
export function toCsvRow(r: {
  id: string;
  duration_ms: number;
  severity: string;
  table_name?: string | null;
  rpc_name?: string | null;
  created_at: string | Date;
}): Array<string | number> {
  return [
    r.id,
    r.duration_ms,
    r.severity,
    r.table_name || '',
    r.rpc_name || '',
    new Date(r.created_at).toISOString(),
  ];
}
