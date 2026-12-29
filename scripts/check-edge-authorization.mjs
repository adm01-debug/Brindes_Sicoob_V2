#!/usr/bin/env node
/**
 * check-edge-authorization
 * --------------------------------------------------------------
 * Gate de CI estático que valida:
 *
 *   1. COVERAGE: toda edge function em `supabase/functions/<name>/`
 *      está declarada em `_shared/edge-authz-manifest.ts`. Edges
 *      novas SEM declaração explícita falham o build (fail-closed).
 *
 *   2. ENFORCEMENT: edges declaradas como `supervisor` ou `dev`
 *      DEVEM importar `authorize` do `_shared/authorize.ts` e
 *      passar `requireRole` correspondente. Inspeção AST das chamadas
 *      reais — alternativas custom são permitidas se
 *      `skipAnonBypassTest`/`skipAuthBypassTest` justificarem.
 *
 *   3. ANTI-REGRESSION: detecta funções que tinham `authorize(...)`
 *      e foram modificadas removendo a chamada (heurística simples).
 *
 * Uso local:
 *   node scripts/check-edge-authorization.mjs
 *
 * Integração CI: step adicional em `.github/workflows/ci.yml` ao
 * lado dos demais gates (security-definer-acl, smoke tags, etc.).
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { findSecretExposure, inspectAuthorization } from './lib/edge-authorization-contract.mjs';
import { requiredFunctions } from './ci/verify-supabase-functions-published.mjs';

// Importado por `tests/scenarios/edge-runtime-contract.scenario.mjs`: nesse caso o
// módulo só precisa expor o contrato. Sem a guarda, o gate rodava inteiro como
// efeito colateral do import e chamava process.exit antes dos testes rodarem.
const sendoExecutadoDiretamente =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;

const FN_DIR = 'supabase/functions';
const MANIFEST_PATH = `${FN_DIR}/_shared/edge-authz-manifest.ts`;
const CONFIG_PATH = 'supabase/config.toml';

function executarGate() {
  // 1) Carrega o manifest (parse via regex para evitar import dinâmico de TS)
  const manifestSrc = readFileSync(MANIFEST_PATH, 'utf8');
  const entries = new Map();
  {
    // Captura name + bloco completo da entrada para parse robusto
    const re = /^\s+"([a-z0-9-]+)":\s*\{([^}]+)\}/gm;
    let m;
    while ((m = re.exec(manifestSrc)) !== null) {
      const body = m[2];
      const cat = body.match(/category:\s*"([a-z]+)"/)?.[1];
      const enforcedBy = body.match(/enforcedBy:\s*"([a-z-]+)"/)?.[1] ?? 'shared-authorize';
      const gatewayMatch = body.match(/gatewayVerifyJwt:\s*(true|false)/)?.[1];
      const gatewayVerifyJwt = gatewayMatch === undefined ? undefined : gatewayMatch === 'true';
      const runtime = body.match(/runtime:\s*"(deployed|source-only)"/)?.[1] ?? 'deployed';
      if (cat) entries.set(m[1], { category: cat, enforcedBy, gatewayVerifyJwt, runtime });
    }
  }

  // 2) Lista funções no FS
  const fns = readdirSync(FN_DIR).filter((d) => {
    if (d.startsWith('_')) return false;
    try {
      return (
        statSync(join(FN_DIR, d)).isDirectory() && statSync(join(FN_DIR, d, 'index.ts')).isFile()
      );
    } catch {
      return false;
    }
  });

  const errors = [];
  const warnings = [];

  // O CLI usa config.toml ao publicar. Funções que validam JWT no próprio
  // handler e aceitam publishable keys precisam registrar explicitamente o
  // comportamento do gateway para um redeploy não alterar o contrato remoto.
  const configSrc = readFileSync(CONFIG_PATH, 'utf8');
  const gatewayConfig = new Map();
  {
    const re = /^\[functions\.([a-z0-9-]+)\]\s*$([\s\S]*?)(?=^\[|(?![\s\S]))/gm;
    let match;
    while ((match = re.exec(configSrc)) !== null) {
      const verifyJwt = /^verify_jwt\s*=\s*(true|false)\s*(?:#.*)?$/m.exec(match[2])?.[1];
      if (verifyJwt !== undefined) gatewayConfig.set(match[1], verifyJwt === 'true');
    }
  }

  // 3) Coverage check
  const missingFromManifest = fns.filter((f) => !entries.has(f));
  const ghostInManifest = [...entries.keys()].filter((k) => !fns.includes(k));

  for (const fn of missingFromManifest) {
    errors.push(
      `[manifest] Edge function "${fn}" não está declarada em edge-authz-manifest.ts. ` +
        `Adicione a entrada com a categoria correta (public/authenticated/supervisor/dev/service/scoped).`,
    );
  }
  for (const fn of ghostInManifest) {
    errors.push(
      `[manifest] Manifest declara "${fn}" mas a função não existe em supabase/functions/. ` +
        `Remova a entrada ou recrie a função.`,
    );
  }
  for (const [fn, entry] of entries) {
    if (entry.gatewayVerifyJwt === undefined) continue;
    const configured = gatewayConfig.get(fn);
    if (configured !== entry.gatewayVerifyJwt) {
      errors.push(
        `[gateway] ${fn}: manifest exige verify_jwt=${entry.gatewayVerifyJwt}, ` +
          `mas supabase/config.toml registra ${configured ?? 'nenhum valor'}.`,
      );
    }
  }

  const stripComments = (code) => code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
  // Stub inerte: a função só responde 410 e não lê segredo, cliente ou rede.
  // Nesse caso não existe papel a exigir — a autorização é "ninguém", e publicar
  // a função é justamente o que apaga a versão antiga do endpoint.
  const ehStubInerte = (code) => /status:\s*410/.test(code)
    && !/createClient|Deno\.env\.get|\bfetch\s*\(|from ['"]npm:/.test(code);

  // 4) Enforcement check para supervisor/dev
  const ROLE_REQUIRED = {
    supervisor: ['supervisor', 'dev'], // accept either at the call site
    dev: ['dev'],
  };
  for (const fn of fns) {
    const entry = entries.get(fn);
    if (!entry) continue;
    if (!ROLE_REQUIRED[entry.category]) continue; // só validamos supervisor/dev

    const path = join(FN_DIR, fn, 'index.ts');
    let src;
    try {
      src = readFileSync(path, 'utf8');
    } catch {
      errors.push(`[enforcement] ${fn}: index.ts ausente.`);
      continue;
    }

    const evidence = inspectAuthorization(src);
    if (ehStubInerte(stripComments(src)) && !/from ['"]\.\.\/_shared\/authorize\.ts['"]/.test(src)) continue;
    if (entry.enforcedBy === 'custom') {
      const { validatesIdentity, validatesRole } = evidence;
      if (!validatesIdentity || !validatesRole) {
        errors.push(
          `[enforcement] ${fn} (categoria=${entry.category}, custom): não há prova estática ` +
            `conjunta de JWT válido e papel técnico. Use authorize() ou valide auth.getUser() ` +
            `e user_roles/has_role no próprio corpo.`,
        );
      }
      continue;
    }

    const expected = ROLE_REQUIRED[entry.category];
    if (!evidence.sharedRoles.some((role) => expected.includes(role))) {
      errors.push(
        `[enforcement] ${fn} (categoria=${entry.category}): não há chamada aguardada ` +
          `ao authorize importado com requireRole ${expected.join(' ou ')}. ` +
          `Comentários, exemplos e opções de outras chamadas não comprovam autorização.`,
      );
    }
  }

  // 4c) Categoria `authenticated`: o handler precisa autenticar o chamador.
  // O gateway não basta: com verify_jwt=false ele aceita qualquer um, e com true
  // aceita a chave anon do projeto (também é um JWT assinado). Até 28/11/2026
  // este gate só olhava supervisor/dev, e kit-ai-builder, kit-identity-suggest
  // e quote-sync (`authenticated`) aceitavam chamada anônima. Prova por AST
  // (inspectAuthorization) em cada .ts da função, exceto testes: authorize()
  // ou authenticateUser() com resultado usado, authenticateRequest() aguardado,
  // ou auth.getUser(). Também passam o stub inerte que só responde 410 e a
  // autenticação própria declarada (`enforcedBy: "custom"`) atrás de gateway
  // fechado (`gatewayVerifyJwt: true`, conferido contra o config.toml no passo 3).
  for (const fn of fns) {
    const entry = entries.get(fn);
    if (entry?.category !== 'authenticated') continue;
    if (entry.enforcedBy === 'custom' && entry.gatewayVerifyJwt === true) continue;
    const dir = join(FN_DIR, fn);
    const sources = readdirSync(dir)
      .filter((f) => f.endsWith('.ts') && !/\.test\.ts$|_test\.ts$/.test(f))
      .map((f) => readFileSync(join(dir, f), 'utf8'));
    const authenticates = sources.some((code) => {
      const evidence = inspectAuthorization(code);
      return evidence.sharedAuth || evidence.validatesIdentity;
    });
    const code = sources.map(stripComments).join('\n');
    const inertStub = ehStubInerte(code);
    if (!authenticates && !inertStub) {
      errors.push(
        `[enforcement] ${fn} (categoria=authenticated): nenhuma chamada efetiva a authorize(), ` +
          `authenticateUser(), authenticateRequest() ou auth.getUser() no handler; qualquer anônimo chama a função.`,
      );
    }
  }

  // 4.1) Anti-exfiltração: nenhuma edge pode devolver credenciais de serviço
  // no corpo da resposta (incidente migrate-helper). Detecta o uso das envs
  // sensíveis fora de um client Supabase (createClient) legítimo.
  const SECRET_ENVS = ['SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_DB_URL'];
  for (const fn of fns) {
    const path = join(FN_DIR, fn, 'index.ts');
    let src;
    try {
      src = readFileSync(path, 'utf8');
    } catch {
      continue;
    }
    for (const env of SECRET_ENVS) {
      // Padrão proibido: env sensível dentro de JSON.stringify / objeto de resposta.
      const re = new RegExp(
        `(JSON\\.stringify\\([^;]{0,400}${env}|(?:service_role|db_url|serviceRole|dbUrl)\\s*:\\s*Deno\\.env\\.get\\(["']${env}["']\\))`,
        's',
      );
      if (re.test(src)) {
        errors.push(
          `[exfiltration] ${fn}: parece retornar ${env} no corpo da resposta. ` +
            `Credenciais de serviço NUNCA podem ser expostas por uma edge function.`,
        );
      }
    }
    // Mesma regra por AST: segue o valor por variável até `Response`/`JSON.stringify`/helpers de
    // resposta (a regex acima só enxergava `JSON.stringify(...ENV` literal e algumas chaves).
    const reported = new Set();
    for (const exposure of findSecretExposure(src, SECRET_ENVS)) {
      const key = `${exposure.env}:${exposure.line}`;
      if (reported.has(key) || errors.some((e) => e.startsWith(`[exfiltration] ${fn}:`) && e.includes(exposure.env))) continue;
      reported.add(key);
      errors.push(
        `[exfiltration] ${fn}:${exposure.line}: ${exposure.env} chega ao corpo de uma resposta. ` +
          `Credenciais de serviço NUNCA podem ser expostas por uma edge function.`,
      );
    }
  }

  // 4b) Contrato de runtime: `runtime: "source-only"` declara que a função fica
  // como fonte e NÃO sobe. Até aqui o campo era uma declaração sem fiscal — nada
  // impedia uma função marcada como fonte de entrar na allowlist de publicação,
  // nem avisava da contradição. Recupera a ideia do contrato de runtime da
  // PR #119 (fechada sem merge), aplicada ao que a main já declara.
  const publicadas = new Set(requiredFunctions);
  for (const [fn, entry] of entries) {
    if (entry.runtime === 'source-only' && publicadas.has(fn)) {
      errors.push(
        `[runtime] ${fn}: o manifesto declara runtime "source-only" (fonte preservada, não publicada), ` +
          `mas a função está na allowlist de publicação de verify-supabase-functions-published.mjs. ` +
          `Decida: ou remove da allowlist, ou tira o "source-only" do manifesto.`,
      );
    }
  }
  for (const fn of publicadas) {
    if (!entries.has(fn)) {
      errors.push(
        `[runtime] ${fn}: está na allowlist de publicação mas não existe no manifesto de autorização.`,
      );
    }
  }
  for (const problema of verificarContratoDeCron(entries, { publicadas })) errors.push(problema);
}

if (sendoExecutadoDiretamente) executarGate();

/**
 * Contrato de cron <-> publicação. Exportada para o cenário
 * `tests/scenarios/edge-runtime-contract.scenario.mjs` cobrar a mesma regra
 * sem rodar o CLI.
 *
 * @param {Map<string, {runtime?: string}>} entries manifesto já lido
 * @param {{dir?: string, publicadas?: Set<string>}} [opcoes]
 * @returns {string[]} erros, vazio quando o contrato está cumprido
 */
export function verificarContratoDeCron(
  entries,
  { dir = 'supabase/migrations', publicadas: publicado } = {},
) {
  const erros = [];
  let arquivos = [];
  try {
    arquivos = readdirSync(dir)
      .filter((f) => f.endsWith('.sql'))
      .sort();
  } catch {
    return erros; // árvores sintéticas de teste podem não ter migrations
  }
  const publicadasDoContrato = publicado ?? new Set(requiredFunctions);
  // slug -> primeira linha que cita dispatch_internal_edge
  const primeiraChamada = new Map();
  // slug -> arquivo que desfaz o agendamento
  const desagendado = new Map();
  for (const arquivo of arquivos) {
    const caminho = join(dir, arquivo);
    const src = readFileSync(caminho, 'utf8');
    const despacha = /dispatch_internal_edge\(\s*'([a-z0-9-]+)'/.exec(src);
    if (despacha) {
      const linha = src.slice(0, despacha.index).split('\n').length;
      if (!primeiraChamada.has(despacha[1])) primeiraChamada.set(despacha[1], `${caminho}:${linha}`);
    }
    if (/cron\.unschedule/.test(src) || /DROP\s+FUNCTION\s+(IF\s+EXISTS\s+)?public\.run_/.test(src)) {
      for (const m of src.matchAll(/cron\.schedule\(\s*'([a-z0-9-]+)'/g)) desagendado.set(m[1], arquivo);
      for (const m of src.matchAll(/DROP\s+FUNCTION\s+(?:IF\s+EXISTS\s+)?public\.run_([a-z0-9_]+)/g)) {
        desagendado.set(m[1].replace(/_/g, '-'), arquivo);
      }
    }
  }
  for (const [slug, origem] of primeiraChamada) {
    const entry = entries.get(slug);
    if (!entry || publicadasDoContrato.has(slug)) continue;
    if (desagendado.has(slug)) continue; // rotina desfeita em migration posterior
    erros.push(
      `[runtime] ${slug}: agendada por cron (${origem}) via dispatch_internal_edge, ` +
        `mas não está na allowlist de publicação (runtime "${entry.runtime ?? 'deployed'}"). ` +
        `O job dispara HTTP e recebe 404 sem falhar. Ou publica, ou remove o cron.`,
    );
  }
  return erros;
}

// 4c) Contract de cron: toda edge citada por `dispatch_internal_edge('<slug>')`
// em migration precisa estar PUBLICADA. Sem isto, um cron novo aponta para uma
// edge que a allowlist não sobe — `net.http_post` recebe 404 e o job fica
// verde no `cron.job` enquanto não faz nada. Foi assim que o EDG-26 passou:
// `cleanup-notifications` marcada "source-only" e agendada em
// 20261218240000_var102 (`23 3 * * 0`).
//
// A chamada não é o job: migration posterior pode desagendar (`cron.unschedule`
// na mesma janela do DO) ou apagar o dispatcher (`DROP FUNCTION ... run_<slug>`).
// 20261231090000_edg26_desagenda_cleanup_notifications.sql faz exatamente isso.
// Ler só o `dispatch_internal_edge` acusava uma rotina que não existe mais.

// 5) Output
console.log(`\n🔐 Edge Authorization Gate`);
console.log(`   Edges no FS: ${fns.length}`);
console.log(`   Edges no manifest: ${entries.size}`);
const somenteFonte = [...entries].filter(([, e]) => e.runtime === 'source-only').map(([fn]) => fn);
console.log(`   Publicadas pela allowlist: ${publicadas.size}`);
console.log(`   Só fonte (não publicadas): ${somenteFonte.length}${somenteFonte.length ? ` — ${somenteFonte.sort().join(', ')}` : ''}`);
console.log(`   Categorias:`);
const byCat = new Map();
for (const [, e] of entries) byCat.set(e.category, (byCat.get(e.category) ?? 0) + 1);
for (const [cat, n] of [...byCat.entries()].sort()) {
  console.log(`     - ${cat.padEnd(15)} ${n}`);
}

if (warnings.length) {
  console.log(`\n⚠️  ${warnings.length} aviso(s):`);
  for (const w of warnings) console.log(`   ${w}`);
}

if (errors.length === 0) {
  console.log(
    `\n✅ Authorization coverage: OK (${fns.length}/${fns.length} declaradas; contratos estáticos conferidos).`,
  );
  process.exit(0);
}

console.error(`\n❌ ${errors.length} erro(s) de autorização:\n`);
for (const e of errors) console.error(`   ${e}`);

if (process.env.GITHUB_ACTIONS === 'true') {
  console.log(
    `::error title=Edge authorization gate failed::${errors.length} edge(s) sem declaração ou enforcement de autorização. Veja log completo.`,
  );
}
process.exit(1);
