// Executa o handler real: o arquivo importa `npm:`, que o Vitest não resolve,
// então é transpilado e recebe as dependências por `require`.
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as zod from 'zod';

type Handler = (req: Request) => Promise<Response>;

const authorize = vi.fn();
const fetchWithBreaker = vi.fn();
const lerSegredo = vi.fn(() => 'valor-de-teste');

const DEPENDENCIAS: Record<string, unknown> = {
  'npm:zod@3.23.8': zod,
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
  beforeEach(() => vi.clearAllMocks());

  it.each([401, 403])('repassa a recusa %s sem ler a credencial nem consultar o Dropbox', async (status) => {
    for (const action of ['list', 'check']) {
      authorize.mockResolvedValueOnce({ ok: false, response: new Response(null, { status }) });
      expect((await pedir({ action })).status).toBe(status);
    }
    expect(lerSegredo).not.toHaveBeenCalled();
    expect(fetchWithBreaker).not.toHaveBeenCalled();
  });

  it('exige papel interno e lista para quem tem', async () => {
    authorize.mockResolvedValueOnce({ ok: true });
    fetchWithBreaker.mockResolvedValueOnce(Response.json({ entries: [], cursor: 'c', has_more: false }));
    const resposta = await pedir({ action: 'list', path: '/artes' });
    expect(resposta.status).toBe(200);
    expect(authorize).toHaveBeenCalledWith(expect.any(Request), { requireRole: 'supervisor' });
  });
});
