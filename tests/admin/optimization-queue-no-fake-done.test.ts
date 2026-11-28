import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

/**
 * ADM-29: a fila de otimizacao marcava itens como concluidos sem executar nada.
 * Nao existe edge function, job ou RPC que aplique a mudanca descrita em um
 * item; o codigo dormia 1,5s e gravava `done` com um `executed_at` inventado.
 */
const fonte = readFileSync('src/pages/admin/telemetry/useOptimizationQueue.ts', 'utf8');

describe('fila de otimizacao nao finge execucao (ADM-29)', () => {
  it('nunca fecha um item como done', () => {
    expect(fonte).not.toContain("'done' | 'blocked' = 'done'");
    expect(fonte).not.toMatch(/_status:\s*'done'/);
  });

  it('nao inventa executed_at no resultado', () => {
    expect(fonte).not.toContain('executed_at');
  });

  it('fecha o item como skipped com motivo explicito', () => {
    expect(fonte).toContain("finalStatus: 'skipped' | 'blocked' = 'skipped'");
    expect(fonte).toContain("reason: 'no_executor'");
  });

  it('nao existe executor de otimizacao no projeto', () => {
    // Se um dia existir, este teste deve ser trocado pelo teste do executor real.
    const fs = require('node:fs') as typeof import('node:fs');
    const dirs = fs.readdirSync('supabase/functions');
    const executor = dirs.filter((nome) => /optim|bridge-optim/.test(nome));
    expect(executor.filter((nome) => nome !== 'crm-db-bridge' && nome !== 'external-db-bridge')).toEqual([]);
  });
});
