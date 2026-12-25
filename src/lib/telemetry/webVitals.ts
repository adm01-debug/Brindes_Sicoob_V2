import { onCLS, onLCP, onTTFB, onFCP, onINP, type Metric } from 'web-vitals';
import { createClientLogger } from './structuredLogger';

const log = createClientLogger('performance.web-vitals');

/**
 * Reporta métricas de Core Web Vitals para o logger estruturado.
 * web-vitals v5 removeu onFID em favor de onINP (responsividade real).
 */
export function reportWebVitals() {
  const handleMetric = ({ name, value, delta, id, rating, entries }: Metric) => {
    const payload = {
      metric_id: id,
      value: Math.round(name === 'CLS' ? value * 1000 : value),
      delta: Math.round(name === 'CLS' ? delta * 1000 : delta),
      rating,
      navigation_type: entries[0]?.entryType === 'navigation' ? (entries[0] as PerformanceNavigationTiming).type : 'unknown',
    };

    log.info(`metric_${name.toLowerCase()}`, payload);
    // Métrica não vira erro no Sentry (gastaria a cota de erros): o desempenho já
    // chega lá pela medição do browserTracing.
  };

  onCLS(handleMetric);
  onLCP(handleMetric);
  onFCP(handleMetric);
  onTTFB(handleMetric);
  onINP(handleMetric);
}
