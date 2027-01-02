import { describe, expect, it } from 'vitest';
// @ts-expect-error script .mjs sem tipos
import { loadAuthorizedTargets } from '../../scripts/db/apply-sicoob-migrations.mjs';

type Target = { version: string; sql: string };
const targets = loadAuthorizedTargets() as Target[];
const versoes = targets.map((t) => t.version);

describe('lote pendente autorizado (medido em 02/01/2027)', () => {
  it('não volta a incluir as versões substituídas', () => {
    for (const v of [
      '20261218240000',
      '20261218250000',
      '20261218260000',
      '20261222203000',
      '20261222210000',
    ]) {
      expect(versoes).not.toContain(v);
    }
  });

  it('mantém o lote na ordem em que foi ensaiado', () => {
    const lote = [
      '20261222193000',
      '20261226005800',
      '20261227000000',
      '20261227120000',
      '20261230103000',
      '20261226131000',
      '20261226134300',
      '20261231010000',
      '20261231150000',
      '20270101090000',
      '20270101090020',
      '20270102130000',
    ];
    expect(versoes.filter((v) => lote.includes(v))).toEqual(lote);
  });

  it('o ajuste do lote vem depois do que ele corrige', () => {
    const ajuste = targets.find((t) => t.version === '20270102130000');
    expect(ajuste?.sql).toContain('NEW.central_id IS DISTINCT FROM OLD.central_id');
    expect(ajuste?.sql).toContain('America/Sao_Paulo');
    expect(ajuste?.sql.replace(/--.*$/gm, '')).not.toContain('CURRENT_DATE');
    expect(ajuste?.sql).toContain("jobname = 'expirar-orcamentos'");
  });
});
