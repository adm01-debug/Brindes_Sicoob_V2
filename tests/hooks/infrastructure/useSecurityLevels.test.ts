import { describe, expect, it } from 'vitest';
import {
  MIN_DETECTIONS,
  REPEAT_FAILURE_THRESHOLD,
  buildSecurityLevels,
  type SecuritySource,
} from '@/hooks/infrastructure/useSecurityLevels';

const bot = (ip: string, blocked: boolean, at = '2026-12-10T00:00:00.000Z') => ({
  ip_address: ip,
  blocked,
  created_at: at,
});
const login = (ip: string, success: boolean) => ({
  ip_address: ip,
  success,
  created_at: '2026-12-10T00:00:00.000Z',
});
const source = (table: SecuritySource['table'], rows: number, error: string | null = null): SecuritySource => ({
  table,
  rows,
  error,
});

describe('SLO 4 medido (PLA-T089)', () => {
  it('sem deteccao nao vira veredito de bom', () => {
    const r = buildSecurityLevels([], [], 30);
    expect(r.status).toBe('sem_dados');
    expect(r.failureRate).toBeNull();
  });

  it('deteccao sem bloqueio e atencao, mesmo com volume alto', () => {
    const rows = Array.from({ length: 12 }, (_, i) => bot(`10.0.0.${i}`, false));
    const r = buildSecurityLevels(rows, [], 30);
    expect(r.detections).toBe(12);
    expect(r.mitigated).toBe(0);
    expect(r.unmitigated).toBe(12);
    expect(r.status).toBe('atencao');
  });

  it('todas bloqueadas e nenhum reincidente e bom', () => {
    const rows = Array.from({ length: MIN_DETECTIONS }, (_, i) => bot(`10.0.1.${i}`, true));
    const r = buildSecurityLevels(rows, [login('10.0.1.1', false)], 30);
    expect(r.status).toBe('bom');
    expect(r.detectedIps).toBe(MIN_DETECTIONS);
  });

  it('IP reincidente sem bloqueio impede o veredito bom', () => {
    const detections = Array.from({ length: MIN_DETECTIONS }, (_, i) => bot(`10.0.2.${i}`, true));
    const failures = Array.from({ length: REPEAT_FAILURE_THRESHOLD }, () => login('192.168.9.9', false));
    const r = buildSecurityLevels(detections, failures, 30);
    expect(r.reincidentIps).toBe(1);
    expect(r.reincidentWithoutBlock).toBe(1);
    expect(r.status).toBe('atencao');
  });

  it('fonte cega derruba o veredito mesmo com numeros bons', () => {
    const rows = Array.from({ length: MIN_DETECTIONS }, (_, i) => bot(`10.0.3.${i}`, true));
    const r = buildSecurityLevels(rows, [], 30, [
      source('bot_detection_log', rows.length),
      source('login_attempts', 0, 'permission denied'),
    ]);
    expect(r.status).toBe('atencao');
  });

  it('calcula taxa de falha de login do periodo', () => {
    const r = buildSecurityLevels([], [login('1.1.1.1', true), login('1.1.1.2', false)], 30);
    expect(r.loginAttempts).toBe(2);
    expect(r.loginFailures).toBe(1);
    expect(r.failureRate).toBe(0.5);
  });
});