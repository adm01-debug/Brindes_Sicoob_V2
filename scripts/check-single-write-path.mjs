#!/usr/bin/env node
/**
 * PLC-28 — caminho único de escrita no banco.
 *
 * O banco de produção só pode mudar de duas formas: migration aplicada pelo
 * workflow aprovado, ou alteração feita por uma edge function com
 * `service_role` (que é auditada). O inimigo é o terceiro caminho: alguém
 * rodando `supabase db push`, `psql` ou um script com a connection string na
 * mão — fora do controle de versão, sem PR, sem migration.
 *
 * Este gate acha os atalhos e recusa:
 *
 * 1. comando que empurra schema (`db push`, `migration up`, `psql -c DDL`)
 *    fora dos workflows autorizados;
 * 2. arquivo `.sql` fora de `supabase/migrations` que contém DDL — DDL solto é
 *    migration disfarçada;
 * 3. variável de conexão direta (`DATABASE_URL`, `SUPABASE_DB_PASSWORD`)
 *    lida por código de aplicação.
 *
 * Uso: node scripts/check-single-write-path.mjs [--json]
 */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Workflows que podem aplicar schema — e o motivo de cada um. */
export const WORKFLOWS_AUTORIZADOS = {
  'apply-sicoob-migrations.yml': 'aplicação com workflow_dispatch + confirmação digitada + environment construction',
};

const COMANDOS_PROIBIDOS = [
  /\bsupabase\s+db\s+push\b/,
  /\bsupabase\s+migration\s+up\b/,
  /\bpsql\b[^\n]*\s-c\s*['"]?\s*(ALTER|CREATE|DROP|GRANT|REVOKE)\b/i,
];

const VARS_CONEXAO = [/process\.env\.DATABASE_URL\b/, /process\.env\.SUPABASE_DB_PASSWORD\b/];

const DDL = /^\s*(ALTER|CREATE|DROP|GRANT|REVOKE)\s+(TABLE|POLICY|FUNCTION|TYPE|INDEX|TRIGGER|SCHEMA|ROLE|EXTENSION)\b/im;

/**
 * SQL de prova em Postgres descartavel (scripts/qa/) recria schema do zero.
 * Nao e atalho de producao — e o oposto: e o lugar onde se testa sem tocar no
 * banco oficial. A marca e explicita no cabecalho do arquivo, para o gate nao
 * depender de adivinhar pela pasta.
 */
const MARCA_DESCARTAVEL = /Postgres\s+descart[aá]vel|PostgreSQL\s+\d+\s+isolado|banco\s+descart[aá]vel/i;

/**
 * Fixture de QA tambem se reconhece pela forma: cria os papeis do Supabase
 * (`anon`/`authenticated` com NOLOGIN) e o schema do zero. Nenhum banco real
 * aceita `CREATE ROLE anon` — no projeto oficial esses papeis ja existem.
 */
const FIXTURE_QA = /CREATE\s+ROLE\s+anon\s+NOLOGIN/i;

const IGNORAR_DIR = new Set(['node_modules', '.git', 'dist', 'build', 'coverage', '.orfaos']);

function listar(dir, filtro) {
  if (!existsSync(dir)) return [];
  const saida = [];
  for (const nome of readdirSync(dir)) {
    if (IGNORAR_DIR.has(nome)) continue;
    const completo = join(dir, nome);
    const info = statSync(completo);
    if (info.isDirectory()) saida.push(...listar(completo, filtro));
    else if (filtro(nome)) saida.push(completo);
  }
  return saida;
}

export function analisar({ workflows, scripts, sqlForaDeMigrations, codigoApp }) {
  const achados = [];

  for (const [nome, texto] of Object.entries(workflows)) {
    if (WORKFLOWS_AUTORIZADOS[nome]) continue;
    for (const regex of COMANDOS_PROIBIDOS) {
      if (regex.test(texto)) {
        achados.push({ tipo: 'push-fora-do-workflow-autorizado', arquivo: `.github/workflows/${nome}` });
        break;
      }
    }
  }

  for (const [arquivo, texto] of Object.entries(scripts)) {
    if (arquivo.endsWith('check-single-write-path.mjs')) continue; // as regex deste gate
    for (const regex of COMANDOS_PROIBIDOS) {
      if (regex.test(texto)) {
        achados.push({ tipo: 'comando-de-schema-em-script', arquivo });
        break;
      }
    }
  }

  for (const [arquivo, texto] of Object.entries(sqlForaDeMigrations)) {
    if (MARCA_DESCARTAVEL.test(texto) || FIXTURE_QA.test(texto)) continue;
    // Baseline de schema e dump de referencia, nao escrita: nao tem destino.
    if (/schema-baseline\.sql$/.test(arquivo)) continue;
    // Fixture de QA sem cabecalho: reconhecida por desligar os triggers durante
    // a carga. Em banco real isso seria um incidente, nunca um caminho normal.
    if (/^SET\s+session_replication_role\s*=\s*replica/im.test(texto)) continue;
    if (DDL.test(texto)) achados.push({ tipo: 'ddl-fora-de-migrations', arquivo });
  }

  for (const [arquivo, texto] of Object.entries(codigoApp)) {
    for (const regex of VARS_CONEXAO) {
      if (regex.test(texto)) {
        achados.push({ tipo: 'conexao-direta-na-aplicacao', arquivo });
        break;
      }
    }
  }

  return achados;
}

function coletar() {
  const workflows = {};
  const wfDir = join(raiz, '.github/workflows');
  if (existsSync(wfDir)) {
    for (const nome of readdirSync(wfDir)) {
      if (nome.endsWith('.yml') || nome.endsWith('.yaml')) {
        workflows[nome] = readFileSync(join(wfDir, nome), 'utf8');
      }
    }
  }

  const scripts = {};
  for (const completo of listar(join(raiz, 'scripts'), (n) => n.endsWith('.mjs') || n.endsWith('.cjs') || n.endsWith('.js'))) {
    scripts[relative(raiz, completo)] = readFileSync(completo, 'utf8');
  }

  const sqlForaDeMigrations = {};
  const sqlDir = join(raiz, 'supabase');
  if (existsSync(sqlDir)) {
    for (const nome of readdirSync(sqlDir)) {
      const completo = join(sqlDir, nome);
      if (statSync(completo).isDirectory()) continue;
      if (nome.endsWith('.sql')) sqlForaDeMigrations[`supabase/${nome}`] = readFileSync(completo, 'utf8');
    }
  }
  for (const completo of listar(join(raiz, 'scripts'), (n) => n.endsWith('.sql'))) {
    sqlForaDeMigrations[relative(raiz, completo)] = readFileSync(completo, 'utf8');
  }

  const codigoApp = {};
  for (const completo of listar(join(raiz, 'src'), (n) => /\.(ts|tsx)$/.test(n))) {
    codigoApp[relative(raiz, completo)] = readFileSync(completo, 'utf8');
  }

  return { workflows, scripts, sqlForaDeMigrations, codigoApp };
}

function main() {
  const achados = analisar(coletar());
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify({ achados }, null, 2));
    process.exit(achados.length ? 1 : 0);
  }
  if (!achados.length) {
    console.log('✅ Escrita no banco tem caminho unico: migrations por workflow aprovado, nada de DDL solto.');
    return;
  }
  console.error(`❌ ${achados.length} atalho(s) de escrita no banco:`);
  for (const a of achados) console.error(`  • [${a.tipo}] ${a.arquivo}`);
  process.exit(1);
}

if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) main();
