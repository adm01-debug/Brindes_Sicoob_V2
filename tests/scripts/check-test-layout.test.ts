import { describe, expect, it, afterEach } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const RAIZ = process.cwd();
const SCRIPT = join(RAIZ, 'scripts', 'check-test-layout.mjs');

const temporarias: string[] = [];

function bancada(arquivos: string[]) {
  const dir = mkdtempSync(join(tmpdir(), 'layout-'));
  temporarias.push(dir);
  mkdirSync(join(dir, 'scripts'), { recursive: true });
  copyFileSync(SCRIPT, join(dir, 'scripts', 'check-test-layout.mjs'));
  for (const rel of arquivos) {
    const completo = join(dir, rel);
    mkdirSync(join(completo, '..'), { recursive: true });
    writeFileSync(completo, '// teste\n', 'utf8');
  }
  return dir;
}

function executa(dir: string) {
  try {
    execFileSync(process.execPath, [join(dir, 'scripts', 'check-test-layout.mjs')], {
      cwd: dir,
      stdio: 'pipe',
    });
    return 0;
  } catch (erro) {
    return (erro as { status?: number }).status ?? 1;
  }
}

afterEach(() => {
  while (temporarias.length > 0) rmSync(temporarias.pop()!, { recursive: true, force: true });
});

describe('check-test-layout (PLC-16)', () => {
  it('aceita testa em tests/', () => {
    expect(executa(bancada(['tests/lib/a.test.ts', 'tests/components/b.test.tsx']))).toBe(0);
  });

  it('aceita spec de Playwright em e2e/', () => {
    expect(executa(bancada(['e2e/login.spec.ts']))).toBe(0);
  });

  it('aceita teste Deno junto da funcao', () => {
    expect(executa(bancada(['supabase/functions/sicoob-x/index.test.ts']))).toBe(0);
  });

  it('reprova teste dentro de src/__tests__ - o terceiro diretorio', () => {
    expect(executa(bancada(['src/components/Button/__tests__/Button.test.tsx']))).toBe(1);
  });

  it('reprova o diretorio src/tests/', () => {
    expect(executa(bancada(['src/tests/hooks/useCoisa.test.ts']))).toBe(1);
  });

  it('reprova teste arquivado em docs/', () => {
    expect(executa(bancada(['docs/historico/velho.test.ts']))).toBe(1);
  });

  it('lista o caminho do arquivo fora do lugar na saida', () => {
    const dir = bancada(['src/tests/hooks/useCoisa.test.ts']);
    let saida = '';
    try {
      execFileSync(process.execPath, [join(dir, 'scripts', 'check-test-layout.mjs')], { cwd: dir, stdio: 'pipe' });
    } catch (erro) {
      saida = String((erro as { stderr?: Buffer }).stderr ?? '');
    }
    expect(saida).toContain('src/tests/hooks/useCoisa.test.ts');
  });
});