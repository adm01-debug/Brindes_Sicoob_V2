import { describe, expect, it } from 'vitest';
import {
  EXPLAIN_OPTIONS,
  QUERIES_TO_EXPLAIN,
  RPC_ERROR_PREFIX,
  TABLES_TO_EXPLAIN,
  inspectPlanOutput,
} from '../../scripts/db-performance-audit.lib.mjs';

describe('gate de performance nao aceita falso verde (PLA-T012)', () => {
  it('erro devolvido como texto pelo RPC conta como falha', () => {
    const r = inspectPlanOutput(`${RPC_ERROR_PREFIX} relation "orders" does not exist`);
    expect(r.ok).toBe(false);
    expect(r.reason).toContain('does not exist');
  });

  it('plano vazio conta como falha', () => {
    expect(inspectPlanOutput('').ok).toBe(false);
    expect(inspectPlanOutput(undefined).ok).toBe(false);
    expect(inspectPlanOutput('   ').ok).toBe(false);
  });

  it('plano com Index Scan passa', () => {
    const r = inspectPlanOutput('Limit (cost=0.28..8.29 rows=1 width=32)\n  -> Index Scan using quotes_created_at_idx on quotes');
    expect(r.ok).toBe(true);
    expect(r.seqScan).toBe(false);
  });

  it('seq scan no texto passa mas sinaliza varredura completa', () => {
    const r = inspectPlanOutput('Seq Scan on profiles  (cost=0.00..1.00 rows=1 width=8)');
    expect(r.ok).toBe(true);
    expect(r.seqScan).toBe(true);
  });

  it('le o plano JSON completo e acha Seq Scan em no filho', () => {
    const plano = JSON.stringify([
      {
        Plan: {
          'Node Type': 'Limit',
          Plans: [
            { 'Node Type': 'Seq Scan', 'Relation Name': 'workspace_notifications' },
          ],
        },
      },
    ]);
    const r = inspectPlanOutput(plano);
    expect(r.ok).toBe(true);
    expect(r.nodeTypes).toEqual(['Limit', 'Seq Scan']);
    expect(r.seqScan).toBe(true);
  });

  it('plano JSON so com Index Scan nao sinaliza seq scan', () => {
    const plano = JSON.stringify([
      { Plan: { 'Node Type': 'Limit', Plans: [{ 'Node Type': 'Index Scan' }] } },
    ]);
    const r = inspectPlanOutput(plano);
    expect(r.seqScan).toBe(false);
    expect(r.nodeTypes).toEqual(['Limit', 'Index Scan']);
  });

  it('opcoes de EXPLAIN pedem o plano completo em JSON', () => {
    expect(EXPLAIN_OPTIONS).toContain('FORMAT JSON');
  });

  it('toda tabela do gate tem query propria com filtro', () => {
    for (const table of TABLES_TO_EXPLAIN) {
      const query = QUERIES_TO_EXPLAIN[table];
      expect(query, `tabela ${table} sem query no mapa`).toBeTruthy();
      expect(query).not.toMatch(/SELECT \* FROM \w+ LIMIT 100$/);
    }
  });
});