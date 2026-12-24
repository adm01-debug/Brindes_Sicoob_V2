import { describe, expect, it, afterEach } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync, copyFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const RAIZ = process.cwd();
const SCRIPT = join(RAIZ, 'scripts', 'check-test-quarantine.mjs');
const REGISTRO = join(RAIZ, 'tests', 'QUARANTENA.md');

/** Monta uma raiz descartável com `scripts/`, `tests/` e uma tabela de quarentena. */
function bancada(tabela: string) {
  const dir = mkdtempSync(join(tmpdir(), 'quarentena-'));
  mkdirSync(join(dir, 'scripts'), { recursive: true });
  mkdirSync(join(dir, 'tests'), { recursive: true });
  copyFileSync(SCRIPT, join(dir, 'scripts', 'check-test-quarantine.mjs'));
  const cabecalho = '| Arquivo | Dono | Prazo | Motivo |\n|---|---|---|---|\n';
  writeFileSync(join(dir, 'tests', 'QUARANTENA.md'), '# Quarentena\n\n' + cabecalho + tabela, 'utf8');
  return dir;
}

function escreveTeste(dir: string, corpo: string) {
  writeFileSync(join(dir, 'tests', 'exemplo.test.ts'), corpo, 'utf8');
}

function roda(dir: string, hoje = '2026-12-24') {
  try {
    const out = execFileSync('node', [join(dir, 'scripts', 'check-test-quarantine.mjs'), `--hoje=${hoje}`, '--json'], {
      cwd: dir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return { code: 0, json: JSON.parse(out) };
  } catch (e: any) {
    return { code: e.status ?? 1, json: JSON.parse(e.stdout || '{}') };
  }
}

const criadas: string[] = [];
function bancadaRegistrada(tabela: string) {
  const d = bancada(tabela);
  criadas.push(d);
  return d;
}
afterEach(() => {
  while (criadas.length) {
    const d = criadas.pop()!;
    try { rmSync(d, { recursive: true, force: true }); } catch { /* Windows pode segurar o handle */ }
  }
});

describe('check-test-quarantine (PLC-17)', () => {
  it('skip sem marcador é achado', () => {
    const d = bancadaRegistrada('');
    escreveTeste(d, `import { it } from 'vitest';\nit.skip('x', () => {});\n`);
    const r = roda(d);
    expect(r.code).toBe(1);
    expect(r.json.achados.map((a: any) => a.kind)).toContain('skip-sem-quarentena');
  });

  it('marcador sem linha no registro é achado', () => {
    const d = bancadaRegistrada('');
    escreveTeste(d, `// quarentena: rede oscila | dono: time | prazo: 2099-01-01\nit.skip('x', () => {});\n`);
    const r = roda(d);
    expect(r.code).toBe(1);
    expect(r.json.achados.map((a: any) => a.kind)).toContain('quarentena-fora-do-registro');
  });

  it('marcador + linha no registro + prazo no futuro passa', () => {
    const d = bancadaRegistrada('| tests/exemplo.test.ts | time | 2099-01-01 | rede oscila |\n');
    escreveTeste(d, `// quarentena: rede oscila | dono: time | prazo: 2099-01-01\nit.skip('x', () => {});\n`);
    const r = roda(d);
    expect(r.code).toBe(0);
    expect(r.json.achados).toEqual([]);
  });

  it('prazo vencido é achado mesmo com tudo registrado', () => {
    const d = bancadaRegistrada('| tests/exemplo.test.ts | time | 2026-12-01 | rede oscila |\n');
    escreveTeste(d, `// quarentena: rede oscila | dono: time | prazo: 2026-12-01\nit.skip('x', () => {});\n`);
    const r = roda(d, '2026-12-24');
    expect(r.code).toBe(1);
    expect(r.json.achados.map((a: any) => a.kind)).toContain('quarentena-vencida');
  });

  it('linha do registro sem skip no código é obsoleta', () => {
    const d = bancadaRegistrada('| tests/exemplo.test.ts | time | 2099-01-01 | ja consertou |\n');
    escreveTeste(d, `it('x', () => {});\n`);
    const r = roda(d);
    expect(r.code).toBe(1);
    expect(r.json.achados.map((a: any) => a.kind)).toContain('registro-obsoleto');
  });

  it('a tabela real do repositório não tem linha fora do formato', () => {
    const linhas = readFileSync(REGISTRO, 'utf8')
      .split('\n')
      .filter((l) => l.trim().startsWith('|') && !/^\|[\s|:-]+\|$/.test(l.trim()))
      .slice(1); // fora o cabeçalho
    for (const l of linhas) {
      const cols = l.split('|').slice(1, -1).map((c) => c.trim());
      expect(cols.length, l).toBeGreaterThanOrEqual(4);
      expect(cols[2], l).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
});