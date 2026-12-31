// @vitest-environment node
/**
 * EDG-34: a `secure-upload` usa o mesmo scanner obrigatório de EDG-28 e falha fechada quando ele é
 * exigido; sem scanner nenhum, o upload segue, mas a auditoria não pode dizer que o arquivo foi visto.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  uploads: [] as { bucket: string; path: string }[],
  logs: [] as { status_code: number; scan_result: Record<string, unknown> }[],
}));

vi.mock('../../supabase/functions/_shared/auth.ts', () => ({
  authenticateRequest: async () => ({
    userId: 'u-1',
    localServiceClient: {
      storage: {
        from: (bucket: string) => ({
          upload: async (path: string) => {
            state.uploads.push({ bucket, path });
            return { data: { path }, error: null };
          },
        }),
      },
      from: () => ({
        insert: async (row: (typeof state.logs)[number]) => {
          state.logs.push(row);
          return { error: null };
        },
      }),
    },
  }),
  authErrorResponse: () => new Response('', { status: 401 }),
}));

vi.mock('../../supabase/functions/_shared/zod-validate.ts', () => ({
  // `zod-validate.ts` importa `zod` pelo specifier do Deno (`npm:zod@3.23.8`),
  // que o vitest não resolve (não é pacote Node). O teste mede o scanner, não
  // a validação de corpo, então o stub basta.
  z: {},
  parseJsonBody: async () => ({ ok: true }),
  validateBody: () => ({ ok: true }),
}));

vi.mock('../../supabase/functions/_shared/contract-envelope.ts', () => ({
  // O envelope de contrato vive na `main` e importa `zod` por specifier do
  // Deno (`npm:zod@3.23.8`), que o runner do vitest não resolve. Aqui basta
  // devolver o FormData cru no formato que o handler espera.
  parseContractFormData: async (req: Request) => {
    const form = await req.formData();
    const file = form.get('file') as File | null;
    return {
      ok: true,
      form,
      file: file
        ? { filename: file.name, size: file.size, type: file.type }
        : { filename: '', size: 0, type: '' },
    };
  },
  contractResponseHeaders: () => ({}),
}));

vi.mock('../../supabase/functions/_shared/edge-contracts.ts', () => ({
  EDGE_CONTRACTS: { 'secure-upload': {} },
  EDGE_CONTRACT_LEGACY_MESSAGES: {},
}));

const SCANNER = {
  SICOOB_MALWARE_SCANNER_URL: 'https://scanner.test/scan',
  SICOOB_MALWARE_SCANNER_TOKEN: 'token-de-teste',
};

let handler: (req: Request) => Promise<Response>;
let env: Record<string, string> = {};
const fetchSpy = vi.fn();

beforeAll(async () => {
  vi.stubGlobal('Deno', {
    env: { get: (name: string) => env[name] },
    serve: (fn: typeof handler) => {
      handler = fn;
    },
  });
  await import('../../supabase/functions/secure-upload/index');
});

beforeEach(() => {
  env = {};
  state.uploads.length = 0;
  state.logs.length = 0;
  fetchSpy.mockReset();
  vi.stubGlobal('fetch', fetchSpy);
});

afterEach(() => vi.restoreAllMocks());

function send(fields: Record<string, string> = {}, versao?: string) {
  const body = new FormData();
  body.append('file', new File(['conteudo'], 'arte.png', { type: 'image/png' }));
  for (const [key, value] of Object.entries(fields)) body.append(key, value);
  const headers = versao ? { 'x-contract-version': versao } : undefined;
  return handler(new Request('https://exemplo.invalid', { method: 'POST', body, headers }));
}

const verdict = (body: unknown, status = 200) =>
  fetchSpy.mockResolvedValue(new Response(JSON.stringify(body), { status }));

describe('secure-upload com o scanner obrigatório', () => {
  it('parecer limpo libera e registra quem analisou', async () => {
    env = { ...SCANNER };
    verdict({ clean: true, engine: 'clamav' });

    expect((await send()).status).toBe(200);
    expect(fetchSpy.mock.calls[0]?.[0]).toBe(SCANNER.SICOOB_MALWARE_SCANNER_URL);
    expect(fetchSpy.mock.calls[0]?.[1].headers['X-Document-Purpose']).toBe('generic_upload');
    expect(state.uploads[0]?.bucket).toBe('personalization-images');
    expect(state.logs[0]?.scan_result).toMatchObject({ scanned: true, source: 'clamav' });
  });

  it('arquivo reprovado vai para a quarentena e responde 403', async () => {
    env = { ...SCANNER };
    verdict({ clean: false, engine: 'clamav' });

    expect((await send()).status).toBe(403);
    expect(state.uploads.map((u) => u.bucket)).toEqual(['quarantine']);
    expect(state.logs[0]?.status_code).toBe(403);
    expect(state.logs[0]?.scan_result).toMatchObject({ scanned: true });
  });

  it.each([{}, { clean: true }, null])(
    'resposta sem parecer (%j) bloqueia sem contar como analisado',
    async (body) => {
      env = { ...SCANNER };
      verdict(body);

      expect((await send({}, 'v2')).status).toBe(403);
      expect(state.uploads.map((u) => u.bucket)).toEqual(['quarantine']);
      expect(state.logs[0]?.scan_result).toMatchObject({ scanned: false, source: 'scanner' });
    },
  );

  it.each([
    ['scanner fora do ar', { ...SCANNER }],
    [
      'configuração pela metade',
      { SICOOB_MALWARE_SCANNER_URL: SCANNER.SICOOB_MALWARE_SCANNER_URL },
    ],
    ['exigido sem chave', { UPLOAD_SCAN_REQUIRED: 'true' }],
  ])('%s: 503 e nada é gravado no storage', async (_nome, vars) => {
    env = vars;
    fetchSpy.mockRejectedValue(new Error('offline'));

    expect((await send({}, 'v2')).status).toBe(503);
    expect(state.uploads).toEqual([]);
    expect(state.logs[0]).toMatchObject({
      status_code: 503,
      scan_result: { scanned: false, error: true },
    });
  });

  it('sem scanner nenhum o upload segue, auditado como não analisado', async () => {
    expect((await send()).status).toBe(200);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(state.logs[0]?.scan_result).toMatchObject({ scanned: false, source: 'nenhum' });
  });

  it('arte vai para a pasta de quem enviou; a quarentena não muda', async () => {
    const arte = { bucket: 'mockup-art-files', folder: 'mockup-art' };
    await send(arte, 'v2');
    expect(state.uploads[0]?.path).toMatch(/^verified\/u-1\/mockup-art\//);

    env = { ...SCANNER };
    verdict({ clean: false });
    await send(arte, 'v2');
    expect(state.uploads[1]?.path).toMatch(/^suspect\/mockup-art\//);
  });

  it('hash desconhecido no VirusTotal não conta como analisado', async () => {
    env = { VIRUSTOTAL_API_KEY: 'vt' };
    fetchSpy.mockResolvedValue(new Response('', { status: 404 }));

    expect((await send()).status).toBe(200);
    expect(state.logs[0]?.scan_result).toMatchObject({ scanned: false, source: 'VirusTotal' });
  });
});
