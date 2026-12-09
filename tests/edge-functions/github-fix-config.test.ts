import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  abrirPr,
  conferir,
  ErroGitHub,
  resumirConferencia,
  type ContextoGitHub,
} from '../../supabase/functions/github-fix-config/fluxo';
import {
  avaliarPackageJson,
  avaliarTsconfigNode,
  classificarStatusGitHub,
  nomeBranchCorrecao,
  podeAbrirNovaPr,
  removerComentariosJson,
  repoValido,
} from '../../supabase/functions/github-fix-config/verificacoes';

const raiz = (arquivo: string) => readFileSync(resolve(process.cwd(), arquivo), 'utf8');
const b64 = (texto: string) => Buffer.from(texto, 'utf8').toString('base64');

describe('github-fix-config — regras de arquivo', () => {
  it('tsconfig.node.json e package.json REAIS do repo estão em dia (comentário do tsconfig incluso)', () => {
    expect(avaliarTsconfigNode(raiz('tsconfig.node.json')).status).toBe('em_dia');
    expect(avaliarPackageJson(raiz('package.json')).status).toBe('em_dia');
  });

  it('não impõe noEmit nem types: o conserto antigo os removia e quebrava o typecheck', () => {
    const ok = avaliarTsconfigNode(
      '{"compilerOptions":{"strict":true,"moduleResolution":"bundler","noEmit":true,"types":["node"]},"include":["vite.config.ts"]}',
    );
    expect(ok.status).toBe('em_dia');
    const quebrado = avaliarTsconfigNode(
      '{"compilerOptions":{"moduleResolution":"node","noEmit":true,"types":["node"]},"include":[]}',
    );
    expect(quebrado.status).toBe('divergente');
    expect(quebrado.problemas).toHaveLength(3);
    const novo = JSON.parse(quebrado.novoConteudo as string);
    expect(novo.compilerOptions).toMatchObject({ strict: true, moduleResolution: 'bundler', noEmit: true, types: ['node'] });
    expect(novo.include).toEqual(['vite.config.ts']);
  });

  it('remove comentários sem tocar em "//" dentro de strings', () => {
    const limpo = removerComentariosJson('{ /* a */ "u": "http://x//y", // fim\n "n": 1 }');
    expect(JSON.parse(limpo)).toEqual({ u: 'http://x//y', n: 1 });
  });

  it('JSON inválido vira erro, sem conteúdo corrigido', () => {
    const r = avaliarTsconfigNode('{ nao é json');
    expect(r.status).toBe('erro');
    expect(r.novoConteudo).toBeUndefined();
    expect(avaliarPackageJson('').status).toBe('erro');
  });

  it('package.json sem build:dev ganha o script e preserva o resto e a quebra de linha final', () => {
    const r = avaliarPackageJson('{\n  "name": "x",\n  "scripts": { "build": "vite build" }\n}\n');
    expect(r.status).toBe('divergente');
    const novo = r.novoConteudo as string;
    expect(novo.endsWith('}\n')).toBe(true);
    expect(JSON.parse(novo)).toEqual({
      name: 'x',
      scripts: { build: 'vite build', 'build:dev': 'vite build --mode development' },
    });
  });

  it('package.json sem scripts também é corrigível', () => {
    expect(JSON.parse(avaliarPackageJson('{"name":"x"}').novoConteudo as string).scripts['build:dev']).toBeTruthy();
  });

  it('valida repo, branch e intervalo entre PRs', () => {
    expect(repoValido('adm01-debug/Brindes_Sicoob_V2')).toBe(true);
    for (const ruim of ['', 'sem-barra', 'a/b/c', '../x/y', 'a b/c']) expect(repoValido(ruim)).toBe(false);
    expect(nomeBranchCorrecao(new Date('2026-12-09T13:05:30Z'))).toBe('claude/fix-config-261209-1305');
    const agora = Date.parse('2026-12-09T13:00:00Z');
    expect(podeAbrirNovaPr(null, agora)).toBe(true);
    expect(podeAbrirNovaPr('2026-12-09T12:56:00Z', agora)).toBe(false);
    expect(podeAbrirNovaPr('2026-12-09T12:55:00Z', agora)).toBe(true);
  });

  it('classifica os erros do GitHub em códigos estáveis', () => {
    expect(classificarStatusGitHub(401).codigo).toBe('github_token_invalido');
    expect(classificarStatusGitHub(403).codigo).toBe('github_sem_permissao');
    expect(classificarStatusGitHub(404).codigo).toBe('github_nao_encontrado');
    expect(classificarStatusGitHub(422).codigo).toBe('github_conflito');
    expect(classificarStatusGitHub(500).codigo).toBe('github_indisponivel');
  });
});

// --- fluxo com fetch simulado: nada aqui toca o GitHub de verdade ------------

interface Chamada {
  metodo: string;
  caminho: string;
  corpo: Record<string, unknown> | null;
}

function simularGitHub(opcoes: {
  tsconfig: string;
  pacote: string;
  falhas?: Record<string, number>;
  branchExiste?: boolean;
}) {
  const chamadas: Chamada[] = [];
  const resp = (status: number, corpo: unknown = {}) =>
    new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });
  const fetchFn = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const caminho = String(url).replace('https://api.github.com/repos/adm01-debug/Brindes_Sicoob_V2', '') || '/';
    const metodo = init?.method ?? 'GET';
    chamadas.push({ metodo, caminho, corpo: init?.body ? JSON.parse(String(init.body)) : null });
    const chave = `${metodo} ${caminho.split('?')[0]}`;
    if (opcoes.falhas?.[chave]) return resp(opcoes.falhas[chave] as number, { message: 'x' });
    if (caminho === '/') return resp(200, { default_branch: 'main' });
    if (caminho.startsWith('/contents/tsconfig.node.json') && metodo === 'GET')
      return resp(200, { sha: 'sha-ts', content: b64(opcoes.tsconfig) });
    if (caminho.startsWith('/contents/package.json') && metodo === 'GET')
      return resp(200, { sha: 'sha-pkg', content: b64(opcoes.pacote) });
    if (caminho === '/git/ref/heads/main') return resp(200, { object: { sha: 'sha-main' } });
    if (caminho === '/git/refs' && metodo === 'POST') return opcoes.branchExiste ? resp(422) : resp(201);
    if (metodo === 'DELETE') return resp(204);
    if (metodo === 'PUT') return resp(200);
    if (caminho === '/pulls') return resp(201, { html_url: 'https://github.com/o/r/pull/9', number: 9 });
    return resp(404);
  });
  const ctx: ContextoGitHub = {
    fetchFn: fetchFn as unknown as typeof fetch,
    token: 'tok',
    repo: 'adm01-debug/Brindes_Sicoob_V2',
  };
  return { ctx, chamadas, fetchFn };
}

const TS_OK = raiz('tsconfig.node.json');
const PKG_OK = raiz('package.json');
const TS_RUIM = '{"compilerOptions":{"strict":false},"include":[]}';
const PKG_RUIM = '{"name":"x","scripts":{}}';

describe('github-fix-config — conferir (somente leitura)', () => {
  it('sem divergência: só GETs e tudo em dia', async () => {
    const { ctx, chamadas } = simularGitHub({ tsconfig: TS_OK, pacote: PKG_OK });
    const r = await conferir(ctx);
    expect(r.arquivos.map((a) => a.status)).toEqual(['em_dia', 'em_dia']);
    expect(chamadas.every((c) => c.metodo === 'GET')).toBe(true);
  });

  it('com divergência: lista problemas e a resposta não vaza sha nem conteúdo', async () => {
    const { ctx } = simularGitHub({ tsconfig: TS_RUIM, pacote: PKG_RUIM });
    const resumo = resumirConferencia(await conferir(ctx));
    expect(resumo.arquivos.map((a) => a.status)).toEqual(['divergente', 'divergente']);
    expect(JSON.stringify(resumo)).not.toMatch(/sha-|novoConteudo|tok/);
  });

  it('403 do GitHub vira github_sem_permissao e derruba a conferência', async () => {
    const { ctx } = simularGitHub({ tsconfig: TS_OK, pacote: PKG_OK, falhas: { 'GET /contents/package.json': 403 } });
    await expect(conferir(ctx)).rejects.toMatchObject({ codigo: 'github_sem_permissao' });
  });

  it('arquivo inexistente (404) vira linha de erro, não derruba a conferência', async () => {
    const { ctx } = simularGitHub({ tsconfig: TS_OK, pacote: PKG_OK, falhas: { 'GET /contents/tsconfig.node.json': 404 } });
    const r = await conferir(ctx);
    expect(r.arquivos[0]).toMatchObject({ arquivo: 'tsconfig.node.json', status: 'erro' });
    expect(r.arquivos[1]?.status).toBe('em_dia');
  });

  it('erro de rede vira github_indisponivel', async () => {
    const ctx: ContextoGitHub = { fetchFn: (async () => { throw new Error('boom'); }) as unknown as typeof fetch, token: 't', repo: 'o/r' };
    await expect(conferir(ctx)).rejects.toBeInstanceOf(ErroGitHub);
  });
});

describe('github-fix-config — abrirPr', () => {
  const agora = new Date('2026-12-09T13:05:30Z');

  it('cria branch nova, grava só nela e abre a PR para a padrão — nunca PUT em main', async () => {
    const { ctx, chamadas } = simularGitHub({ tsconfig: TS_RUIM, pacote: PKG_RUIM });
    const r = await abrirPr(ctx, agora);
    expect(r).toMatchObject({ branch: 'claude/fix-config-261209-1305', pr_numero: 9, arquivos: ['tsconfig.node.json', 'package.json'] });

    const escritas = chamadas.filter((c) => c.metodo !== 'GET');
    expect(escritas.map((c) => `${c.metodo} ${c.caminho}`)).toEqual([
      'POST /git/refs',
      'PUT /contents/tsconfig.node.json',
      'PUT /contents/package.json',
      'POST /pulls',
    ]);
    expect(escritas[0]?.corpo).toMatchObject({ ref: 'refs/heads/claude/fix-config-261209-1305', sha: 'sha-main' });
    for (const put of escritas.filter((c) => c.metodo === 'PUT')) {
      expect(put.corpo?.branch).toBe('claude/fix-config-261209-1305');
      expect(put.corpo?.branch).not.toBe('main');
    }
    expect(escritas[3]?.corpo).toMatchObject({ head: 'claude/fix-config-261209-1305', base: 'main' });
  });

  it('só corrige o arquivo divergente', async () => {
    const { ctx, chamadas } = simularGitHub({ tsconfig: TS_OK, pacote: PKG_RUIM });
    const r = await abrirPr(ctx, agora);
    expect(r.arquivos).toEqual(['package.json']);
    expect(chamadas.filter((c) => c.metodo === 'PUT')).toHaveLength(1);
  });

  it('sem divergência: 409 sem_divergencia e nenhuma escrita', async () => {
    const { ctx, chamadas } = simularGitHub({ tsconfig: TS_OK, pacote: PKG_OK });
    await expect(abrirPr(ctx, agora)).rejects.toMatchObject({ codigo: 'sem_divergencia', http: 409 });
    expect(chamadas.every((c) => c.metodo === 'GET')).toBe(true);
  });

  it('branch do mesmo minuto já existe: tenta de novo com os segundos', async () => {
    const { ctx, chamadas } = simularGitHub({ tsconfig: TS_RUIM, pacote: PKG_OK, branchExiste: true });
    // o simulador devolve 422 sempre; a segunda tentativa também falha e propaga
    await expect(abrirPr(ctx, agora)).rejects.toMatchObject({ codigo: 'github_conflito' });
    const criacoes = chamadas.filter((c) => c.caminho === '/git/refs');
    expect(criacoes.map((c) => c.corpo?.ref)).toEqual([
      'refs/heads/claude/fix-config-261209-1305',
      'refs/heads/claude/fix-config-261209-1305-30',
    ]);
    expect(chamadas.some((c) => c.metodo === 'PUT')).toBe(false);
  });

  it('falha ao criar a PR é classificada', async () => {
    const { ctx } = simularGitHub({ tsconfig: TS_RUIM, pacote: PKG_OK, falhas: { 'POST /pulls': 403 } });
    await expect(abrirPr(ctx, agora)).rejects.toMatchObject({ codigo: 'github_sem_permissao' });
  });

  it('falha ao criar a PR apaga a branch criada e propaga o erro original', async () => {
    const { ctx, chamadas } = simularGitHub({ tsconfig: TS_RUIM, pacote: PKG_OK, falhas: { 'POST /pulls': 403 } });
    await expect(abrirPr(ctx, agora)).rejects.toMatchObject({ codigo: 'github_sem_permissao' });
    const escritas = chamadas.filter((c) => c.metodo !== 'GET').map((c) => `${c.metodo} ${c.caminho}`);
    expect(escritas[escritas.length - 1]).toBe('DELETE /git/refs/heads/claude/fix-config-261209-1305');
  });

  it('falha no PUT de arquivo apaga a branch e não tenta abrir a PR', async () => {
    const { ctx, chamadas } = simularGitHub({
      tsconfig: TS_RUIM,
      pacote: PKG_RUIM,
      falhas: { 'PUT /contents/package.json': 409 },
    });
    await expect(abrirPr(ctx, agora)).rejects.toMatchObject({ codigo: 'github_conflito' });
    const escritas = chamadas.filter((c) => c.metodo !== 'GET').map((c) => `${c.metodo} ${c.caminho}`);
    expect(escritas).toEqual([
      'POST /git/refs',
      'PUT /contents/tsconfig.node.json',
      'PUT /contents/package.json',
      'DELETE /git/refs/heads/claude/fix-config-261209-1305',
    ]);
  });

  it('falha ao apagar a branch não esconde o erro original', async () => {
    const { ctx } = simularGitHub({
      tsconfig: TS_RUIM,
      pacote: PKG_OK,
      falhas: { 'POST /pulls': 403, 'DELETE /git/refs/heads/claude/fix-config-261209-1305': 500 },
    });
    await expect(abrirPr(ctx, agora)).rejects.toMatchObject({ codigo: 'github_sem_permissao' });
  });

  it('antesDeCriarBranch roda antes de qualquer escrita; se lançar, nada é escrito no GitHub', async () => {
    const { ctx, chamadas } = simularGitHub({ tsconfig: TS_RUIM, pacote: PKG_OK });
    const ordem: string[] = [];
    await abrirPr(ctx, agora, async () => {
      ordem.push(`escritas=${chamadas.filter((c) => c.metodo !== 'GET').length}`);
    });
    expect(ordem).toEqual(['escritas=0']);

    const outro = simularGitHub({ tsconfig: TS_RUIM, pacote: PKG_OK });
    await expect(
      abrirPr(outro.ctx, agora, async () => {
        throw new ErroGitHub('auditoria_indisponivel', 503, 'x');
      }),
    ).rejects.toMatchObject({ codigo: 'auditoria_indisponivel' });
    expect(outro.chamadas.every((c) => c.metodo === 'GET')).toBe(true);
  });
});

describe('github-fix-config — contrato da edge', () => {
  const fonte = readFileSync(resolve(process.cwd(), 'supabase/functions/github-fix-config/index.ts'), 'utf8');

  it('exige dev + server-side + aal2 pelo helper compartilhado, antes de ler credencial', () => {
    expect(fonte).toMatch(/authorize\(req,\s*\{\s*requireRole:\s*'dev',\s*enforceServerSide:\s*true,\s*requireAal2:\s*true\s*\}\)/);
    expect(fonte.indexOf('authorize(req')).toBeLessThan(fonte.indexOf("getCredential('GITHUB_TOKEN')"));
  });

  it('grava a tentativa na auditoria ANTES de criar a branch e completa o registro depois', () => {
    expect(fonte).toContain('abrirPr(ctx, new Date(), registrarTentativa)');
    expect(fonte).toContain("status: 'tentativa'");
    expect(fonte).toContain("status: 'pr_aberta'");
    expect(fonte).toContain("status: 'falhou'");
    // a auditoria do sucesso não é mais um insert pós-PR
    expect(fonte.match(/\.insert\(/g)).toHaveLength(1);
  });

  it('não aceita repo nem branch do corpo e nunca devolve o token', () => {
    expect(fonte).not.toMatch(/corpo\.(repo|branch)/);
    expect(fonte).not.toMatch(/json\(\{[^}]*\btoken\b[^}]*\}/);
  });

  it('usa logger estruturado e CORS por origem', () => {
    expect(fonte).toContain("withStructuredLogging('github-fix-config'");
    expect(fonte).toContain('getCorsHeaders');
  });
});
