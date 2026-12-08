import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  avaliarSondas,
  divergenciasDeVerifyJwt,
  funcoesAusentes,
  parseFunctionConfig,
  preVooDoDeploy,
  semDeclaracao,
} from '../../scripts/deploy/contrato-publicacao.mjs';
import { funcoesSemVerificarJwt, medirPreVoo } from '../../scripts/deploy/preflight-publicacao.mjs';
import { publicarFuncoes } from '../../scripts/deploy/publicar-funcoes.mjs';

const RAIZ = resolve(__dirname, '../..');
const TOML = [
  '[functions.aberta]',
  'verify_jwt = false',
  '',
  '# comentario que nao deve virar bloco',
  '[functions.fechada]',
  'verify_jwt = true',
  '',
  '[functions.sem-declaracao]',
  'entrypoint = "./index.ts"',
  '',
].join('\n');

describe('parseFunctionConfig', () => {
  it('lê verify_jwt do bloco certo, sem vazar para o seguinte', () => {
    expect(parseFunctionConfig(TOML, 'aberta')).toEqual({ verifyJwt: false });
    expect(parseFunctionConfig(TOML, 'fechada')).toEqual({ verifyJwt: true });
  });

  it('bloco sem verify_jwt herda o padrão true da CLI', () => {
    expect(parseFunctionConfig(TOML, 'sem-declaracao')).toEqual({ verifyJwt: true });
    expect(parseFunctionConfig(TOML, 'inexistente')).toBeUndefined();
  });

  it('nome com hífen não vira expressão regular', () => {
    expect(parseFunctionConfig('[functions.nao-existe]\nverify_jwt = false\n', 'nao.existe')).toBeUndefined();
  });
});

describe('pré-voo do deploy', () => {
  it('passa com allowlist existente e verify_jwt igual ao config', () => {
    const r = preVooDoDeploy({
      funcoes: ['aberta', 'fechada'],
      raizDoRepo: { arquivos: ['aberta/index.ts', 'fechada/index.ts'] },
      toml: TOML,
      verifyJwtEsperado: { aberta: false, fechada: true },
    });
    expect(r.ok).toBe(true);
    expect(r.total).toBe(2);
  });

  it('reprova função da allowlist sem pasta no repositório', () => {
    const r = preVooDoDeploy({
      funcoes: ['aberta', 'fantasma'],
      raizDoRepo: { arquivos: ['aberta/index.ts'] },
      toml: TOML,
    });
    expect(r.ok).toBe(false);
    expect(r.problemas.join(' ')).toContain('fantasma');
    expect(funcoesAusentes(['fantasma'], { arquivos: [] })).toEqual(['fantasma']);
  });

  it('reprova webhook externo sem verify_jwt = false no config', () => {
    // Sem o bloco, a CLI publica com verify_jwt = true e o emissor sem JWT
    // passa a receber 401 — foi o risco real do webhook-inbound.
    const r = preVooDoDeploy({
      funcoes: ['fechada'],
      raizDoRepo: { arquivos: ['fechada/index.ts'] },
      toml: TOML,
      verifyJwtEsperado: { fechada: false },
    });
    expect(r.ok).toBe(false);
    expect(r.problemas.join(' ')).toMatch(/fechada: verify_jwt esperado false/);
    expect(semDeclaracao(TOML, { 'nao-existe': false })).toEqual(['nao-existe']);
  });

  it('detecta divergência explícita', () => {
    expect(divergenciasDeVerifyJwt(TOML, { aberta: true })).toEqual([
      { slug: 'aberta', esperado: true, efetivo: false, declarado: true },
    ]);
  });
});

describe('contrato real do repositório', () => {
  it('toda função com verify_jwt = false está declarada no config', () => {
    const toml = readFileSync(resolve(RAIZ, 'supabase/config.toml'), 'utf8');
    const semJwt = funcoesSemVerificarJwt(toml);
    expect(semJwt).toContain('health-check');
    expect(semJwt).toContain('webhook-inbound');
    for (const slug of semJwt) {
      expect(parseFunctionConfig(toml, slug), slug).toEqual({ verifyJwt: false });
    }
  });

  it('allowlist publica só função que existe e com auth coerente', () => {
    expect(medirPreVoo(RAIZ)).toEqual({
      ok: true,
      total: expect.any(Number),
      problemas: [],
    });
  });
});

describe('publicador e sonda', () => {
  it('continua publicando depois de uma falha e reporta qual falhou', async () => {
    const chamadas: string[] = [];
    const falhas = await publicarFuncoes({
      funcoes: ['a', 'b', 'c'],
      projeto: 'projeto-fake',
      executar: (slug) => {
        chamadas.push(slug);
        return { status: slug === 'b' ? 1 : 0 } as never;
      },
      log: () => {},
    });
    expect(chamadas).toEqual(['a', 'b', 'c']);
    expect(falhas).toEqual(['b']);
  });

  it('sonda reprova HTTP diferente de 200 e status diferente de ok', () => {
    expect(avaliarSondas([{ nome: 'health-check', status: 200, corpo: { status: 'ok' } }]).ok).toBe(true);
    const r = avaliarSondas([
      { nome: 'health-check', status: 401, corpo: null },
      { nome: 'outra', status: 200, corpo: { status: 'degradado' } },
    ]);
    expect(r.ok).toBe(false);
    expect(r.falhas).toHaveLength(2);
  });
});
