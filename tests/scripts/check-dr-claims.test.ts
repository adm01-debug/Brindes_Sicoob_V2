import { describe, expect, it } from 'vitest';
// @ts-expect-error modulo JS sem tipos
import {
  CLAIM_STATUS,
  classifyArchive,
  classifyReplication,
  classifyVersioning,
  evaluateClaims,
  hasContradiction,
} from '../../scripts/db/dr-claims.lib.mjs';

describe('QA-66 — alegacoes de DR contra a evidencia do banco', () => {
  it('archive_mode desligado contradiz o PITR', () => {
    expect(classifyArchive({ archiveMode: 'off' }).status).toBe(CLAIM_STATUS.CONTRADITA);
  });

  it('archive_mode on sem archive_command contradiz o PITR', () => {
    const r = classifyArchive({ archiveMode: 'on', archiveCommand: '' });
    expect(r.status).toBe(CLAIM_STATUS.CONTRADITA);
    expect(r.detail).toContain('archive_command');
  });

  it('mecanismo funcionando fica INDETERMINADA porque a janela exige o painel', () => {
    const r = classifyArchive({ archiveMode: 'on', archiveCommand: 'wal-push', archivedCount: 10 });
    expect(r.status).toBe(CLAIM_STATUS.INDETERMINADA);
    expect(r.detail).toContain('10 WAL');
  });

  it('qualquer bucket sem versionamento derruba a alegacao', () => {
    const r = classifyVersioning([
      { name: 'a', versioningStatus: 'ENABLED' },
      { name: 'b', versioningStatus: 'DISABLED' },
    ]);
    expect(r.status).toBe(CLAIM_STATUS.CONTRADITA);
    expect(r.detail).toContain('b');
  });

  it('todos os buckets versionados confirmam a alegacao', () => {
    expect(classifyVersioning([{ name: 'a', versioningStatus: 'enabled' }]).status).toBe(CLAIM_STATUS.CONFIRMADA);
  });

  it('lista de buckets vazia nao vira confirmacao', () => {
    expect(classifyVersioning([]).status).toBe(CLAIM_STATUS.INDETERMINADA);
  });

  it('sem replica e sem assinatura a replicacao e contradita', () => {
    const r = classifyReplication({ replicas: 0, subscriptions: 0 });
    expect(r.status).toBe(CLAIM_STATUS.CONTRADITA);
  });

  it('replica em streaming confirma a replicacao', () => {
    expect(classifyReplication({ replicas: 1 }).status).toBe(CLAIM_STATUS.CONFIRMADA);
  });

  it('evaluateClaims devolve as tres alegacoes na ordem do documento', () => {
    const verdicts = evaluateClaims({
      archive: { archiveMode: 'on', archiveCommand: 'wal-push', archivedCount: 5 },
      buckets: [{ name: 'a', versioningStatus: 'DISABLED' }],
      replication: { replicas: 0, subscriptions: 0 },
    });
    expect(verdicts.map((v) => v.id)).toEqual(['pitr', 'versioning', 'replicacao']);
    expect(hasContradiction(verdicts)).toBe(true);
  });
});