import { describe, expect, it } from 'vitest';
import {
  MIN_DETECTIONS,
  REPEAT_FAILURE_THRESHOLD,
  buildSecurityLevels,
  type SecuritySource,
} from '@/hooks/infrastructure/useSecurityLevels';

const bot = (
  ip: string,
  blocked: boolean,
  at = '2026-12-10T00:00:00.000Z',
  detection_reason: string = blocked ? 'rate_limit_exceeded' : 'bot_signature',
) => ({
  ip_address: ip,
  blocked,
  detection_reason,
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

  it('requisicao legitima (blocked false, motivo ok) nao e deteccao nem incidente', () => {
    // O log é compartilhado com o rate-limit: toda requisição boa entra como
    // blocked:false / 'ok'. Antes da correção, 100 reações legítimas + 1 bloqueio
    // davam unmitigated = 100 e o painel pintava 'atencao' para tráfego normal.
    const legit = Array.from({ length: 100 }, (_, i) => bot(`172.16.0.${i}`, false, '2026-12-10T00:00:00.000Z', 'ok'));
    const bloqueio = bot('203.0.113.7', true);
    const r = buildSecurityLevels([...legit, bloqueio], [], 30);
    expect(r.detections).toBe(1);
    expect(r.mitigated).toBe(1);
    expect(r.unmitigated).toBe(0);
    expect(r.detectedIps).toBe(1);
    expect(r.status).toBe('sem_dados');
  });

  it('deteccao com motivo proprio conta como nao mitigada mesmo com blocked false', () => {
    const rows = Array.from({ length: 12 }, (_, i) => bot(`192.0.2.${i}`, false, '2026-12-10T00:00:00.000Z', 'suspicious_ua'));
    const r = buildSecurityLevels(rows, [], 30);
    expect(r.detections).toBe(12);
    expect(r.unmitigated).toBe(12);
    expect(r.status).toBe('atencao');
  });
});
