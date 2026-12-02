import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  CAMINHO_MANIFESTO,
  conferirManifesto,
  montarManifesto,
} from '../../scripts/release/gerar-manifesto-ambientes.mjs';
import { resolveBuildVersion } from '../../scripts/release/build-version.mjs';

const AGORA = () => new Date('2026-12-02T00:00:00.000Z');

describe('manifesto de ambientes (PLA-T001)', () => {
  it('lê o projeto canônico da fonte, não de valor digitado', async () => {
    const m = await montarManifesto({ agora: AGORA });
    // A id vem de supabase/config.toml, que é a única fonte que o CI respeita.
    expect(m.banco.canonico.id).toBe('cfmzkthhgliqelozlmwu');
    expect(m.banco.canonico.fonte).toBe('supabase/config.toml:1');
  });

  it('não confunde alvo proibido de E2E com projeto somente leitura', async () => {
    const m = await montarManifesto({ agora: AGORA });
    const alvosProibidos = m.banco.proibido_como_alvo_de_e2e.map((p: { id: string }) => p.id);
    const somenteLeitura = m.banco.somente_leitura_por_codigo.map((p: { id: string }) => p.id);
    // O oficial é proibido como alvo de ensaio, mas não é somente leitura:
    // migration nele é o fluxo esperado. Trocar isso levaria outro agente a
    // recusar uma migration legítima.
    expect(alvosProibidos).toContain('cfmzkthhgliqelozlmwu');
    expect(somenteLeitura).not.toContain('cfmzkthhgliqelozlmwu');
    expect(somenteLeitura).toEqual(
      expect.arrayContaining(['doufsxqlfjyuvxuezpln', 'pgxfvjmuubtbowutlide']),
    );
  });

  it('usa a allowlist real do verificador de CI e distingue do que existe no repo', async () => {
    const m = await montarManifesto({ agora: AGORA });
    const { requiredFunctions } = await import(
      '../../scripts/ci/verify-supabase-functions-published.mjs'
    );
    expect(m.edges.total).toBe(requiredFunctions.length);
    expect(m.edges.funcoes).toEqual([...requiredFunctions].sort());
    // O repo tem muito mais função do que a allowlist publica; o manifesto tem
    // de mostrar a diferença, senão parece que tudo está no ar.
    expect(m.edges.no_repo).toBeGreaterThan(m.edges.total);
  });

  it('separa migration no repo de migration autorizada a aplicar', async () => {
    const m = await montarManifesto({ agora: AGORA });
    expect(m.migrations.arquivos_no_repo).toBeGreaterThan(m.migrations.na_allowlist_de_aplicacao);
    expect(m.migrations.na_allowlist_de_aplicacao).toBeGreaterThan(0);
  });

  it('carrega a regra de invalidação por escrito', async () => {
    const m = await montarManifesto({ agora: AGORA });
    expect(m.regra_de_invalidacao.enunciado).toMatch(/SHA diferente/i);
    expect(m.regra_de_invalidacao.como_conferir).toContain('--conferir');
  });
});

describe('regra de invalidação (conferirManifesto)', () => {
  it('aprova quando o SHA do manifesto é o do checkout', () => {
    const atual = { sha: 'abc1234def', shaCurto: 'abc1234de' };
    expect(conferirManifesto({ artefato_servido: { sha: 'abc1234def' } }, atual)).toEqual([]);
  });

  it('invalida a evidência quando o SHA mudou', () => {
    const problemas = conferirManifesto(
      { artefato_servido: { sha: 'aaaaaaaaaa' } },
      { sha: 'bbbbbbbbbb' },
    );
    expect(problemas).toHaveLength(1);
    expect(problemas[0]).toMatch(/evidencia invalidada/);
  });

  it('recusa manifesto gravado sem SHA, que seria build fora do fluxo oficial', () => {
    const problemas = conferirManifesto(
      { artefato_servido: { sha: 'desconhecido' } },
      { sha: 'desconhecido' },
    );
    expect(problemas.some((p: string) => /fora do fluxo oficial/.test(p))).toBe(true);
  });

  it('não aprova por omissão quando o manifesto está ilegível', () => {
    expect(conferirManifesto(null, { sha: 'abc' })).toEqual(['manifesto ausente ou ilegivel']);
    expect(conferirManifesto({}, { sha: 'abc' })).toContain('manifesto sem artefato_servido.sha');
  });
});

describe('identidade do build (PLA-T039)', () => {
  it('prefere o SHA do Vercel, que é o publicador oficial', () => {
    const anterior = { ...process.env };
    process.env.VERCEL_GIT_COMMIT_SHA = 'f'.repeat(40);
    process.env.VERCEL_GIT_COMMIT_REF = 'main';
    process.env.GITHUB_SHA = 'a'.repeat(40);
    try {
      const v = resolveBuildVersion({ agora: AGORA });
      expect(v.sha).toBe('f'.repeat(40));
      expect(v.origem).toBe('vercel');
      expect(v.ref).toBe('main');
    } finally {
      process.env = anterior;
    }
  });

  it('ignora valor vazio em vez de aceitá-lo como SHA', () => {
    const anterior = { ...process.env };
    process.env.VERCEL_GIT_COMMIT_SHA = '   ';
    process.env.GITHUB_SHA = 'b'.repeat(40);
    try {
      const v = resolveBuildVersion({ agora: AGORA });
      expect(v.sha).toBe('b'.repeat(40));
      expect(v.origem).toBe('github-actions');
    } finally {
      process.env = anterior;
    }
  });

  it('o manifesto aponta onde conferir o SHA de fora', async () => {
    const m = await montarManifesto({ agora: AGORA });
    expect(m.artefato_servido.onde_conferir.join(' ')).toContain('/version.json');
    expect(CAMINHO_MANIFESTO).toBe('docs/execucao/manifesto-ambientes.json');
  });
});
