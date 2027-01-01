// Executa o handler real: o arquivo importa `npm:`, que o Vitest não resolve,
// então é transpilado e recebe as dependências por `require`.
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as zod from 'zod';
import { resolverPasta } from '../../supabase/functions/dropbox-list/pasta-autorizada';
import { obterToken, temCredencial } from '../../supabase/functions/dropbox-list/credencial';

type Handler = (req: Request) => Promise<Response>;

const authorize = vi.fn();
const fetchWithBreaker = vi.fn();
const segredos: Record<string, string | undefined> = {};
const lerSegredo = vi.fn((nome: string) => segredos[nome]);

vi.stubGlobal('Deno', { env: { get: lerSegredo } });

const DEPENDENCIAS: Record<string, unknown> = {
  'npm:zod@3.23.8': zod,
  './pasta-autorizada.ts': { resolverPasta },
  './credencial.ts': { obterToken, temCredencial },
  '../_shared/authorize.ts': { authorize },
  '../_shared/cors.ts': { getCorsHeaders: () => ({}) },
  '../_shared/bot-protection.ts': { runBotProtection: async () => ({ allowed: true }) },
  '../_shared/structured-logger.ts': { withStructuredLogging: (_nome: string, fn: Handler) => fn },
  '../_shared/external-fetch.ts': { fetchWithBreaker, CircuitOpenError: class extends Error {}, circuitOpenResponse: vi.fn() },
};

function carregarHandler(): Handler {
  const fonte = readFileSync('supabase/functions/dropbox-list/index.ts', 'utf8');
  const { outputText } = ts.transpileModule(fonte, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  let handler: Handler | undefined;
  const deno = { env: { get: lerSegredo }, serve: (fn: Handler) => { handler = fn; } };
  new Function('require', 'exports', 'Deno', outputText)((nome: string) => DEPENDENCIAS[nome], {}, deno);
  if (!handler) throw new Error('dropbox-list não registrou handler');
  return handler;
}

const pedir = (body: unknown) =>
  carregarHandler()(new Request('https://edge.test/dropbox-list', { method: 'POST', body: JSON.stringify(body) }));

describe('dropbox-list', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.assign(segredos, { DROPBOX_ACCESS_TOKEN: 'valor-de-teste', DROPBOX_ROOT_PATH: '/Artes' });
  });

  it.each([401, 403])('repassa a recusa %s sem ler a credencial nem consultar o Dropbox', async (status) => {
    for (const action of ['list', 'check', 'link']) {
      authorize.mockResolvedValueOnce({ ok: false, response: new Response(null, { status }) });
      expect((await pedir({ action })).status).toBe(status);
    }
    expect(lerSegredo).not.toHaveBeenCalled();
    expect(fetchWithBreaker).not.toHaveBeenCalled();
  });

  it('exige papel interno e lista para quem tem', async () => {
    authorize.mockResolvedValueOnce({ ok: true });
    fetchWithBreaker.mockResolvedValueOnce(Response.json({ entries: [], cursor: 'c', has_more: false }));
    const resposta = await pedir({ action: 'list', path: '/artes/2026' });
    expect(resposta.status).toBe(200);
    expect(JSON.parse(fetchWithBreaker.mock.calls[0][2].body).path).toBe('/artes/2026');
    expect(authorize).toHaveBeenCalledWith(expect.any(Request), { requireRole: 'supervisor' });
  });

  it('recusa pasta fora da liberada e não lista nada sem pasta definida', async () => {
    authorize.mockResolvedValue({ ok: true });
    expect((await pedir({ action: 'list', path: '/Financeiro' })).status).toBe(403);
    segredos.DROPBOX_ROOT_PATH = undefined;
    expect((await pedir({ action: 'list' })).status).toBe(400);
    expect(await (await pedir({ action: 'check' })).json()).toEqual({ connected: false });
    expect(fetchWithBreaker).not.toHaveBeenCalled();
  });

  it('gera o link só de arquivo dentro da pasta liberada', async () => {
    authorize.mockResolvedValue({ ok: true });
    expect((await pedir({ action: 'link', path: '/financeiro/folha.pdf' })).status).toBe(403);
    expect(fetchWithBreaker).not.toHaveBeenCalled();

    fetchWithBreaker.mockResolvedValueOnce(Response.json({ link: 'https://dl.test/arte' }));
    expect(await (await pedir({ action: 'link', path: '/artes/arte.pdf' })).json()).toEqual({ link: 'https://dl.test/arte' });
    expect(fetchWithBreaker.mock.calls[0][1]).toMatch(/get_temporary_link$/);
    expect(JSON.parse(fetchWithBreaker.mock.calls[0][2].body)).toEqual({ path: '/artes/arte.pdf' });
  });

  it('continua pasta grande pelo cursor, sem devolver item de fora da pasta liberada', async () => {
    authorize.mockResolvedValue({ ok: true });
    const item = (path_lower: string) => ({ '.tag': 'file', name: 'a.pdf', path_lower });
    fetchWithBreaker.mockResolvedValueOnce(
      Response.json({ entries: [item('/artes/a.pdf'), item('/financeiro/a.pdf')], cursor: 'c2', has_more: false }),
    );
    const { entries } = await (await pedir({ action: 'list', path: '/artes', cursor: 'c1' })).json();
    expect(entries.map((e: { path_lower: string }) => e.path_lower)).toEqual(['/artes/a.pdf']);
    expect(fetchWithBreaker.mock.calls[0][1]).toMatch(/list_folder\/continue$/);
    expect(JSON.parse(fetchWithBreaker.mock.calls[0][2].body)).toEqual({ cursor: 'c1' });
  });

  it('informa a pasta listada: vazio na raiz, caminho completo abaixo dela', async () => {
    authorize.mockResolvedValue({ ok: true });
    segredos.DROPBOX_ROOT_PATH = '/Artes/';
    fetchWithBreaker.mockImplementation(async () => Response.json({ entries: [], cursor: 'c', has_more: false }));
    expect(await (await pedir({ action: 'list' })).json()).toMatchObject({ path: '', root: '/Artes' });
    expect(await (await pedir({ action: 'list', path: '/artes/2026' })).json()).toMatchObject({ path: '/artes/2026', root: '/Artes' });
  });
});

describe('resolverPasta', () => {
  it.each([
    ['', '/Artes/Sicoob'],
    ['/', '/Artes/Sicoob'],
    ['/artes/sicoob/2026', '/artes/sicoob/2026'],
    ['/artes', '/Artes/Sicoob'],
    ['/artes/sicoob-outro', null],
    ['/Financeiro', null],
    ['/artes/sicoob/../financeiro', null],
    ['id:abc123', null],
  ])('%s → %s', (pedido, esperado) => {
    expect(resolverPasta('/Artes/Sicoob/', pedido)).toBe(esperado);
  });

  it.each(['', '/', 'Artes'])('raiz inválida "%s" não libera nada', (raiz) => {
    expect(resolverPasta(raiz, '')).toBeNull();
  });
});
