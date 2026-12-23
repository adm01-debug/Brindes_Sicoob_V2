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
