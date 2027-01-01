import { describe, it, expect } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const RAIZ = process.cwd();
const SCRIPT = join(RAIZ, 'scripts/check-workflow-alertas.mjs');

function bancada(arquivos: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), 'alertas-'));
  const wf = join(dir, '.github', 'workflows');
  mkdirSync(wf, { recursive: true });
  for (const [nome, conteudo] of Object.entries(arquivos)) {
    writeFileSync(join(wf, nome), conteudo, 'utf8');
  }
  return dir;
}

function rodar(dir: string) {
  const r = spawnSync(process.execPath, [SCRIPT], { cwd: dir, encoding: 'utf8' });
  return { codigo: r.status, saida: `${r.stdout}${r.stderr}` };
}

const AGENDADO_SEM_ALERTA = `name: X
on:
  schedule:
    - cron: '0 4 * * *'
  workflow_dispatch:

jobs:
  rodar:
    runs-on: ubuntu-latest
    steps:
      - run: echo oi
`;

const AGENDADO_COM_ALERTA = `${AGENDADO_SEM_ALERTA}
  notificar-falha:
    needs: [rodar]
    if: failure() || cancelled()
    uses: ./.github/workflows/notificar-falha.yml
    with:
      motivo: x
`;

const SO_PR = `name: Y
on:
  pull_request:
    branches: [main]

jobs:
  testar:
    runs-on: ubuntu-latest
    steps:
      - run: echo oi
`;

describe('check-workflow-alertas (PLC-10)', () => {
  it('acusa rotina agendada que falha em silencio', () => {
    const dir = bancada({ 'x.yml': AGENDADO_SEM_ALERTA });
    try {
      const { codigo, saida } = rodar(dir);
      expect(codigo).toBe(1);
      expect(saida).toContain('x.yml');
      expect(saida).toContain('notificar-falha.yml');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('aceita quando o job de alerta esta presente', () => {
    const dir = bancada({ 'x.yml': AGENDADO_COM_ALERTA });
    try {
      expect(rodar(dir).codigo).toBe(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('nao exige alerta de workflow que so roda em pull_request', () => {
    const dir = bancada({ 'y.yml': SO_PR });
    try {
      expect(rodar(dir).codigo).toBe(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('nao confunde `schedule:` de dentro de um step com o gatilho', () => {
    const dir = bancada({
      'z.yml': `name: Z
on:
  pull_request:

jobs:
  testar:
    runs-on: ubuntu-latest
    steps:
      - run: echo "schedule: mentira no nome do arquivo"
`,
    });
    try {
      expect(rodar(dir).codigo).toBe(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('o proprio notificar-falha.yml e dispensado', () => {
    const dir = bancada({
      'notificar-falha.yml': `name: N
on:
  workflow_call:

jobs:
  abrir:
    runs-on: ubuntu-latest
    steps:
      - run: echo
`,
    });
    try {
      expect(rodar(dir).codigo).toBe(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('--json devolve a lista para consumo', () => {
    const dir = bancada({ 'x.yml': AGENDADO_SEM_ALERTA });
    try {
      const r = spawnSync(process.execPath, [SCRIPT, '--json'], { cwd: dir, encoding: 'utf8' });
      const dados = JSON.parse(r.stdout);
      expect(dados.achados).toHaveLength(1);
      expect(dados.achados[0].workflow).toBe('x.yml');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});