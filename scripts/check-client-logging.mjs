#!/usr/bin/env node
/**
 * QA-63 — Client Logging Gate.
 *
 * `docs/OBSERVABILITY.md` §8 promete um gate que "força o uso de
 * `createClientLogger` em rotas críticas (Checkout, Auth, Admin)". Ele não
 * existia: nenhuma tela de rota crítica emitia log estruturado, então uma falha
 * de login ou de envio de orçamento chegava ao Sentry sem request_id e sem
 * evento de início — impossível correlacionar com a Edge Function.
 *
 * Regra: toda página roteada em `/admin`, `/orcamentos` ou `/sicoob`
 * deve importar `createClientLogger` e instanciar o logger pelo menos uma vez.
 * `/auth`, `/sso` e `/loja` ficam fora enquanto essas telas não forem
 * instrumentadas; a lista de exclusão está documentada em docs/OBSERVABILITY.md §8.
 *
 * Uso: node scripts/check-client-logging.mjs [--json]
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const RAIZ = process.cwd();
const ROTAS = ['src/routes/config'];
const PREFIXOS_CRITICOS = ['/admin', '/orcamentos', '/sicoob'];
const TELAS = ['src/pages'];

function listarRotas() {
  const arquivos = [];
  for (const dir of ROTAS) {
    for (const nome of readdirSync(join(RAIZ, dir))) {
      if (nome.endsWith('.ts')) arquivos.push(join(RAIZ, dir, nome));
    }
  }
  return arquivos;
}

/** Extrai os módulos de página roteados sob um prefixo crítico. */
export function telasCriticas() {
  const telas = new Set();
  const re = /path:\s*"(\/[^"]*)"[\s\S]{0,400}?import\("@\/(pages\/[^"]+)"\)/g;
  for (const arquivo of listarRotas()) {
    const texto = readFileSync(arquivo, 'utf8');
    for (const m of texto.matchAll(re)) {
      const rota = m[1];
      if (!PREFIXOS_CRITICOS.some((p) => rota === p || rota.startsWith(`${p}/`))) continue;
      telas.add(m[2]);
    }
  }
  return [...telas].sort();
}

function resolver(modulo) {
  for (const ext of ['.tsx', '.ts', '/index.tsx', '/index.ts']) {
    try {
      const caminho = join(RAIZ, 'src', `${modulo}${ext}`);
      if (statSync(caminho).isFile()) return caminho;
      // eslint-disable-next-line no-empty
    } catch {
      /* tenta a próxima extensão */
    }
  }
  return null;
}

export function auditar() {
  const telas = telasCriticas();
  const semLogger = [];
  for (const modulo of telas) {
    const caminho = resolver(modulo);
    if (!caminho) continue;
    const texto = readFileSync(caminho, 'utf8');
    const importa = /import\s*\{[^}]*createClientLogger[^}]*\}\s*from\s*["']@\/lib\/telemetry\/structuredLogger["']/.test(texto);
    const usa = /createClientLogger\s*\(/.test(texto);
    if (!importa || !usa) semLogger.push(relative(RAIZ, caminho).split('\\').join('/'));
  }
  return { telas: telas.length, semLogger };
}

const json = process.argv.includes('--json');
const { telas, semLogger } = auditar();

if (json) {
  process.stdout.write(JSON.stringify({ telas, semLogger }, null, 2));
} else if (semLogger.length === 0) {
  console.log(`✔ ${telas} telas de rota crítica emitem log estruturado.`);
} else {
  console.error(`✖ ${semLogger.length} de ${telas} telas de rota crítica não emitem log estruturado:`);
  for (const tela of semLogger) console.error(`  - ${tela}`);
  console.error('\nUse `createClientLogger` (src/lib/telemetry/structuredLogger.ts) na entrada da tela.');
}
process.exit(semLogger.length === 0 ? 0 : 1);