import { describe, expect, it } from 'vitest';
import { auditarVercel, PREFIXOS_OBRIGATORIOS } from '../../scripts/check-vercel-deployment-gate.mjs';

const gateCompleto = () => ({
  git: {
    deploymentEnabled: Object.fromEntries(PREFIXOS_OBRIGATORIOS.map((p) => [p, false])),
  },
});

describe('auditarVercel', () => {
  it('aceita config com todos os prefixos desligados', () => {
    expect(auditarVercel(JSON.stringify(gateCompleto()))).toEqual([]);
  });

  it('acusa gate ausente', () => {
    const achados = auditarVercel(JSON.stringify({ rewrites: [] }));
    expect(achados).toHaveLength(1);
    expect(achados[0].regra).toBe('gate-ausente');
  });

  it('acusa quando alguem apaga um prefixo da lista', () => {
    const cfg = gateCompleto();
    delete cfg.git.deploymentEnabled['copilot/**'];
    const achados = auditarVercel(JSON.stringify(cfg));
    expect(achados.some((a) => a.regra === 'prefixo-ausente' && a.detalhe.includes('copilot/**'))).toBe(
      true,
    );
  });

  it('acusa prefixo reinativado com true', () => {
    const cfg = gateCompleto();
    cfg.git.deploymentEnabled['codex/**'] = true;
    const achados = auditarVercel(JSON.stringify(cfg));
    expect(achados).toHaveLength(1);
    expect(achados[0].regra).toBe('prefixo-ativo');
  });

  it('acusa gate em formato invalido', () => {
    expect(auditarVercel(JSON.stringify({ git: { deploymentEnabled: [] } }))[0].regra).toBe(
      'gate-formato',
    );
  });

  it('acusa JSON invalido', () => {
    expect(auditarVercel('{ nao é json').at('0').regra).toBe('json-invalido');
  });

  it('o vercel.json real do repositorio passa', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const raiz = path.resolve(__dirname, '../..');
    expect(auditarVercel(fs.readFileSync(path.join(raiz, 'vercel.json'), 'utf8'))).toEqual([]);
  });
});
