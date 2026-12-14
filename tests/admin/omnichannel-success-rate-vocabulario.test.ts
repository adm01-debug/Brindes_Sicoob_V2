import { describe, expect, it } from 'vitest';
import {
  DELIVERED_LOG_STATUSES,
  isDeliveredLogStatus,
  isFailedLogStatus,
  notificationSuccessRate,
} from '@/lib/notifications/log-status';

/**
 * ADM-28: as edges gravam `success`/`failed`/`error` em `notification_logs`
 * (send-notification/index.ts:178, process-queue/index.ts:127,
 * dispatch-notification-queue/queue-runner.ts:77). O painel so conhecia
 * `sent`/`delivered`, entao dado real caia em "Sem dados".
 */
describe('taxa omnichannel cobre o vocabulario real de notification_logs', () => {
  it('conta os status gravados pelas edges', () => {
    for (const status of ['success', 'failed', 'error']) {
      expect(status === 'success' ? isDeliveredLogStatus(status) : isFailedLogStatus(status)).toBe(true);
    }
  });

  it('mantem `sent` e `delivered` contados para dados legados', () => {
    expect(DELIVERED_LOG_STATUSES).toContain('sent');
    expect(DELIVERED_LOG_STATUSES).toContain('delivered');
  });

  it('calcula a taxa com a mistura real de envios e falhas', () => {
    const taxa = notificationSuccessRate([
      { status: 'success' },
      { status: 'success' },
      { status: 'sent' },
      { status: 'error' },
    ]);
    expect(taxa).toEqual({ delivered: 3, failed: 1, total: 4, pct: 75 });
  });

  it('nao inventa numero quando nenhum envio foi registrado', () => {
    expect(notificationSuccessRate([]).pct).toBeNull();
    expect(notificationSuccessRate([{ status: 'skipped' }]).pct).toBeNull();
  });

  it('ignora status que nao representam tentativa de entrega', () => {
    const taxa = notificationSuccessRate([
      { status: 'success' },
      { status: 'skipped' },
      { status: 'pending' },
    ]);
    expect(taxa.total).toBe(1);
    expect(taxa.pct).toBe(100);
  });

  it('tolera caixa e espacos do provedor', () => {
    expect(isDeliveredLogStatus(' SUCCESS ')).toBe(true);
    expect(isDeliveredLogStatus(null)).toBe(false);
    expect(isFailedLogStatus(undefined)).toBe(false);
  });
});
