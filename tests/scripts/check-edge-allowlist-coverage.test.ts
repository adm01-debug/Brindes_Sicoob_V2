import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  CAMINHO_BASELINE,
  comparar,
  detectarInvocadas,
  lerBaseline,
  listarFuncoes,
  medirFuro,
} from '../../scripts/ci/check-edge-allowlist-coverage.mjs';

describe('detectarInvocadas — só invocação, nunca menção', () => {
  const funcoes = ['quote-approval', 'manage-users', 'visual-search'];

  it('reconhece as quatro formas reais de chamar uma edge', () => {
    expect(detectarInvocadas(funcoes, `supabase.functions.invoke('quote-approval', {})`)).toEqual([
      'quote-approval',
    ]);
    expect(detectarInvocadas(funcoes, `await invokeEdge("manage-users", payload)`)).toEqual([
      'manage-users',
    ]);
    expect(detectarInvocadas(funcoes, `fetch(\`\${url}/functions/v1/visual-search\`)`)).toEqual([
      'visual-search',
    ]);
  });

  it('NÃO conta menção em comentário, tipo ou string de telemetria', () => {
    // Contar menção infla a conta e transforma a catraca em ruído: o nome
    // aparece em comentário, em união de tipos e em evento de analytics.
    const texto = [
      '// quote-approval é a rota pública de aprovação',
      `type Edge = 'manage-users' | 'visual-search';`,
      `track('edge_chamada', { nome: 'quote-approval' });`,
    ].join('\n');
    expect(detectarInvocadas(funcoes, texto)).toEqual([]);
  });

  it('reconhece a URL montada por getSupabaseFunctionUrl', () => {
    // Este era um falso negativo real: a quarta forma de chamar uma edge em
    // `src/` é o helper que monta a URL, e ele não casa com nenhum dos outros
    // três padrões. Dez funções de `src/` são chamadas só assim. O caso que
    // escancarou o furo foi `ai-recommendations`: o E2E a chama pela URL
    // literal, então a catraca a classificava como "só do E2E, não publicar",
    // enquanto `src/hooks/useAIRecommendations.ts:108` a chama em produção
    // justamente por este helper. Sem esta linha, a catraca abençoava
    // despublicar uma função que o produto usa.
    expect(
      detectarInvocadas(funcoes, `fetch(getSupabaseFunctionUrl("quote-approval"), { method: 'POST' })`),
    ).toEqual(['quote-approval']);
    expect(detectarInvocadas(funcoes, `getSupabaseFunctionUrl('manage-users')`)).toEqual([
      'manage-users',
    ]);
  });

  it('não casa nome parcial de outra função', () => {
    expect(detectarInvocadas(['mcp-keys-issue'], `invoke('mcp-keys-issue-v2')`)).toEqual([]);
  });

  it('escapa metacaractere em vez de interpretá-lo', () => {
    expect(detectarInvocadas(['a.b'], `invoke('axb')`)).toEqual([]);
  });
});

describe('comparar — catraca, não relatório', () => {
  it('aprova quando o furo é exatamente o conhecido', () => {
    const r = comparar(['a', 'b'], ['a', 'b']);
    expect(r.novas).toEqual([]);
    expect(r.resolvidas).toEqual([]);
  });

  it('reprova dívida nova', () => {
    expect(comparar(['a', 'b', 'c'], ['a', 'b']).novas).toEqual(['c']);
  });

  it('aponta o que saiu do furo, para o baseline apertar e não afrouxar', () => {
    const r = comparar(['a'], ['a', 'b']);
    expect(r.novas).toEqual([]);
    expect(r.resolvidas).toEqual(['b']);
  });

  it('baseline ausente não vira aprovação por omissão', () => {
    const r = comparar(['a'], null);
    expect(r.problema).toContain(CAMINHO_BASELINE);
    expect(r.novas).toEqual(['a']);
  });
});

describe('estado medido do repositório', () => {
  // medirFuro() varre o repo inteiro e leva ~3s. Chamado dentro de cada `it`,
  // sob carga da suíte completa passava do testTimeout de 5s e o teste falhava
  // sem nenhum defeito real. O repositório não muda durante a execução, então
  // mede-se uma vez só.
  let medido: Awaited<ReturnType<typeof medirFuro>> = null as never;
  beforeAll(async () => {
    medido = await medirFuro();
  }, 60_000);

  it('o baseline versionado bate com o furo de hoje', async () => {
    const medida = medido;
    expect(lerBaseline()).toEqual(medida.furo);
  });

  it('não classifica auxiliar de QA como dívida de publicação', async () => {
    const medida = medido;
    // `e2e-cleanup` é chamada só pelo E2E. Publicar em produção seria o erro
    // oposto ao que esta catraca vigia, então ela não pode entrar no furo.
    expect(medida.apenasE2E).toContain('e2e-cleanup');
    expect(medida.furo).not.toContain('e2e-cleanup');
  });

  it('o furo e a allowlist são conjuntos disjuntos', async () => {
    const { requiredFunctions } = await import(
      '../../scripts/ci/verify-supabase-functions-published.mjs'
    );
    const medida = medido;
    for (const fn of medida.furo) expect(requiredFunctions).not.toContain(fn);
  });

  it('toda função do baseline existe como pasta no repositório', async () => {
    const pastas = new Set(listarFuncoes());
    for (const fn of lerBaseline() ?? []) expect(pastas.has(fn)).toBe(true);
  });

  it('o baseline registra por que a dívida importa', () => {
    const bruto = JSON.parse(readFileSync(CAMINHO_BASELINE, 'utf8'));
    expect(bruto.porQue).toMatch(/nunca recebe correção em produção/);
    expect(bruto.comoRegerar).toContain('--atualizar');
  });
});
