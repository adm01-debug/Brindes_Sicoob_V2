import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EDGE_AUTHZ_MANIFEST } from '../../supabase/functions/_shared/edge-authz-manifest';

/**
 * Papel decidido da `process-queue` (09/12/2026, ver docs/pendencias/EDG-26): utilitário manual,
 * sem cron. Quem entrega a fila agendada é `dispatch-notification-queue`; agendar `process-queue`
 * como segundo consumidor duplicaria entregas, então só entra por decisão do dono.
 */
describe('process-queue: papel e ausência de segundo consumidor da fila', () => {
  it('o manifesto descreve o comportamento real e aponta o dono da entrega', () => {
    const entrada = EDGE_AUTHZ_MANIFEST['process-queue'];
    if (!entrada) throw new Error('process-queue sumiu do manifesto');
    expect(entrada.category).toBe('service');
    // Mudou em 20261218240000_var102: a process-queue passou a ter cron próprio, mas
    // apenas para o expurgo de notificações, não para entregar a fila agendada.
    expect(entrada.rationale).toContain('cron `process-queue`');
    expect(entrada.rationale).toContain('cleanup_old_notifications');
    expect(entrada.rationale).toContain('dispatch-notification-queue');
    expect(entrada.rationale).not.toContain('agrupa nao lidas');
  });

  it('nenhuma migration agenda ou chama a process-queue', () => {
    const dir = resolve(process.cwd(), 'supabase/migrations');
    const agendando = readdirSync(dir)
      .filter((f) => f.endsWith('.sql'))
      .filter((f) => /functions\/v1\/process-queue|jobname\s*:?=?\s*'process-notification-queue'/.test(readFileSync(resolve(dir, f), 'utf8')));
    expect(agendando).toEqual([]);
  });

  it('o despachante da fila continua agendado por migration', () => {
    const sql = readFileSync(resolve(process.cwd(), 'supabase/migrations/20261130210000_dispatch_notification_queue.sql'), 'utf8');
    expect(sql).toContain("functions/v1/dispatch-notification-queue");
    expect(sql).toContain("'notification-queue-dispatch'");
  });
});
