import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Carrega .env local sem dependência de dotenv
const envFile = resolve(process.cwd(), '.env');
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').replace(/\r\n/g, '\n').split('\n')) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)$/);
    if (m && !(m[1] in process.env)) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, '').trim();
    }
  }
}

const TIMEOUT_MS = 15_000;

const defaultTimeoutSignal = (ms) => AbortSignal.timeout(ms);

/**
 * Sonda de liveness da edge `health-check` (GET, sem corpo).
 *
 * Falha fechado: qualquer resposta fora de `{ status: "ok" }`, JSON inválido
 * ou erro de rede devolve `false` em vez de lançar — quem chama decide o
 * exit code.
 */
export async function runHealthcheck({
  supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL,
  anonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  fetchImpl = globalThis.fetch,
  logger = console,
  makeTimeoutSignal = defaultTimeoutSignal,
} = {}) {
  const baseUrl = (supabaseUrl ?? '').trim().replace(/\/+$/, '');
  const key = (anonKey ?? '').trim();

  if (!baseUrl) {
    logger.error('❌ Erro: SUPABASE_URL (ou VITE_SUPABASE_URL) não configurado no .env');
    return false;
  }

  logger.log('🔍 Iniciando Preflight Healthcheck (liveness)...');

  try {
    const response = await fetchImpl(`${baseUrl}/functions/v1/health-check`, {
      method: 'GET',
      headers: key ? { apikey: key } : {},
      signal: makeTimeoutSignal(TIMEOUT_MS),
    });
    const data = await response.json();

    if (response.ok && data?.status === 'ok') {
      logger.log('✅ Liveness check OK — Edge Function está ativa.');
      return true;
    }

    logger.error('❌ Liveness check falhou:', response.status, JSON.stringify(data));
    return false;
  } catch (error) {
    logger.error('❌ Erro ao conectar com a Edge Function de Healthcheck:', error?.message ?? String(error));
    return false;
  }
}

const invokedDirectly =
  Boolean(process.argv[1]) && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedDirectly) {
  const ok = await runHealthcheck();
  process.exit(ok ? 0 : 1);
}