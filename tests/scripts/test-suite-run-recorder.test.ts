import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
// @ts-expect-error módulo .mjs sem tipos
import { recordTestSuiteRun, resolveGitSha } from '../../scripts/lib/test-suite-run-recorder.mjs';

const silencioso = { log: vi.fn(), warn: vi.fn() };
const envCompleto = {
  LOAD_TEST_RECORD: '1',
  SUPABASE_SERVICE_ROLE_KEY: 'chave-de-teste',
  VITE_SUPABASE_URL: 'https://exemplo.supabase.co/',
};

describe('recordTestSuiteRun', () => {
  it('sem LOAD_TEST_RECORD=1 não faz nenhuma chamada de rede', async () => {
    const fetchImpl = vi.fn();
    const r = await recordTestSuiteRun({
      testType: 'load-test',
      results: {},
      env: { SUPABASE_SERVICE_ROLE_KEY: 'x' },
      fetchImpl,
      log: silencioso,
    });
    expect(r.recorded).toBe(false);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('sem chave service_role avisa e não grava', async () => {
    const fetchImpl = vi.fn();
    const warn = vi.fn();
    const r = await recordTestSuiteRun({
      testType: 'load-test',
      results: {},
      env: { LOAD_TEST_RECORD: '1', VITE_SUPABASE_URL: 'https://exemplo.supabase.co' },
      fetchImpl,
      log: { log: vi.fn(), warn },
    });
    expect(r).toEqual({ recorded: false, reason: 'credenciais ausentes' });
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalled();
  });

  it('chama a RPC registrar_test_suite_run com a chave só nos headers', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true, json: async () => 'uuid-1' });
    const r = await recordTestSuiteRun({
      testType: 'load-test',
      results: { p95_ms: 10, passed: true },
      metadata: { git_sha: 'abc' },
      env: envCompleto,
      fetchImpl,
      log: silencioso,
    });
    expect(r).toEqual({ recorded: true, id: 'uuid-1' });
    const [url, init] = fetchImpl.mock.calls[0] as [string, { method: string; headers: Record<string, string>; body: string }];
    expect(url).toBe('https://exemplo.supabase.co/rest/v1/rpc/registrar_test_suite_run');
    expect(init.method).toBe('POST');
    expect(init.headers.apikey).toBe('chave-de-teste');
    expect(init.headers.Authorization).toBe('Bearer chave-de-teste');
    expect(JSON.parse(init.body)).toEqual({
      p_test_type: 'load-test',
      p_results: { p95_ms: 10, passed: true },
      p_metadata: { git_sha: 'abc' },
    });
    expect(init.body).not.toContain('chave-de-teste');
  });

  it('HTTP de erro e falha de rede viram aviso e nunca lançam', async () => {
    const warn = vi.fn();
    const log = { log: vi.fn(), warn };
    const http = await recordTestSuiteRun({
      testType: 'load-test',
      results: {},
      env: envCompleto,
      fetchImpl: vi.fn().mockResolvedValue({ ok: false, status: 403 }),
      log,
    });
    expect(http).toEqual({ recorded: false, reason: 'HTTP 403' });
    const rede = await recordTestSuiteRun({
      testType: 'load-test',
      results: {},
      env: envCompleto,
      fetchImpl: vi.fn().mockRejectedValue(new Error('boom')),
      log,
    });
    expect(rede.recorded).toBe(false);
    expect(warn).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(warn.mock.calls)).not.toContain('chave-de-teste');
  });
});

describe('resolveGitSha', () => {
  it('prefere GITHUB_SHA, cai para git e devolve null se falhar', () => {
    expect(resolveGitSha({ GITHUB_SHA: 'deadbeef' })).toBe('deadbeef');
    expect(resolveGitSha({}, () => Buffer.from('cafe123\n'))).toBe('cafe123');
    expect(
      resolveGitSha({}, () => {
        throw new Error('sem git');
      }),
    ).toBeNull();
  });
});

describe('scripts/load-test.mjs', () => {
  const fonte = readFileSync('scripts/load-test.mjs', 'utf8');

  it('grava antes de definir o código de saída, para que a gravação nunca o altere', () => {
    expect(fonte.indexOf('recordTestSuiteRun(')).toBeGreaterThan(-1);
    expect(fonte.indexOf('recordTestSuiteRun(')).toBeLessThan(fonte.indexOf('process.exitCode = 1'));
    expect(fonte).toContain("testType: 'load-test'");
  });

  it('não lê a chave service_role fora do gravador', () => {
    expect(fonte).not.toMatch(/process\.env\.SUPABASE_SERVICE_ROLE_KEY/);
  });
});
