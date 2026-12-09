/**
 * Grava a execução de uma suíte não funcional em `public.test_suites_runs`
 * pela RPC `registrar_test_suite_run` (EXECUTE só service_role).
 *
 * Opt-in: sem `LOAD_TEST_RECORD=1` não faz nada e o script chamador se comporta
 * como sempre. Nunca lança nem altera o código de saída: falha de gravação vira aviso.
 * A chave service_role vem só do ambiente (`SUPABASE_SERVICE_ROLE_KEY`) e nunca é impressa.
 */
import { execFileSync } from 'node:child_process';

export function resolveGitSha(env = process.env, exec = execFileSync) {
  if (env.GITHUB_SHA) return env.GITHUB_SHA;
  try {
    return String(exec('git', ['rev-parse', 'HEAD'], { stdio: ['ignore', 'pipe', 'ignore'] })).trim() || null;
  } catch {
    return null;
  }
}

/**
 * @param {{ testType: 'webhook-sim'|'load-test'|'fuzzing', results: object, metadata?: object,
 *   env?: Record<string,string|undefined>, fetchImpl?: typeof fetch, log?: Pick<Console,'log'|'warn'> }} opts
 * @returns {Promise<{ recorded: boolean, id?: string, reason?: string }>}
 */
export async function recordTestSuiteRun({
  testType,
  results,
  metadata = {},
  env = process.env,
  fetchImpl = fetch,
  log = console,
}) {
  if (env.LOAD_TEST_RECORD !== '1') return { recorded: false, reason: 'LOAD_TEST_RECORD != 1' };

  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
  const baseUrl = env.VITE_SUPABASE_URL;
  if (!serviceKey || !baseUrl) {
    log.warn('⚠️  LOAD_TEST_RECORD=1 mas faltam SUPABASE_SERVICE_ROLE_KEY e/ou VITE_SUPABASE_URL: execução não gravada.');
    return { recorded: false, reason: 'credenciais ausentes' };
  }

  try {
    const res = await fetchImpl(`${baseUrl.replace(/\/+$/, '')}/rest/v1/rpc/registrar_test_suite_run`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
      },
      body: JSON.stringify({ p_test_type: testType, p_results: results, p_metadata: metadata }),
      // Sem prazo, um Supabase que aceita a conexão e não responde seguraria o teste de carga até o timeout do runner.
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      log.warn(`⚠️  Execução não gravada: registrar_test_suite_run respondeu HTTP ${res.status}.`);
      return { recorded: false, reason: `HTTP ${res.status}` };
    }
    const id = await res.json();
    log.log(`🗂️  Execução gravada em test_suites_runs (${id}).`);
    return { recorded: true, id };
  } catch (err) {
    log.warn(`⚠️  Execução não gravada: ${err instanceof Error ? err.message : String(err)}`);
    return { recorded: false, reason: 'erro de rede' };
  }
}
