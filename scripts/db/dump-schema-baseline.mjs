#!/usr/bin/env node
/**
 * Baseline de schema do banco oficial, versionado no Git.
 *
 * O repositorio carrega um passivo historico de ledger (ver
 * `docs/execucao/ledger-medido-*.md`): nem toda versao do ledger tem arquivo em
 * `supabase/migrations/`, e nem todo arquivo tem efeito comprovado no banco. Logo,
 * `supabase/migrations/` nao reconstroi sozinho a producao — um desastre, um projeto
 * novo ou uma cooperativa nova ficaria imprevisivel.
 *
 * Este script fecha a lacuna gerando `supabase/schema-baseline.sql` a partir do proprio
 * banco oficial. Restaurar o arquivo num projeto vazio recria o schema `public`
 * inteiro (tabelas, tipos, funcoes, policies, triggers e indices) como esta hoje.
 * E schema-only: nenhuma linha de dado, nenhum grant.
 *
 * Uso:
 *   SUPABASE_DB_URL=postgresql://... node scripts/db/dump-schema-baseline.mjs
 *     regenera supabase/schema-baseline.sql e imprime o resumo.
 *   SUPABASE_DB_URL=postgresql://... node scripts/db/dump-schema-baseline.mjs --check
 *     falha (exit 1) se a producao divergir do baseline versionado.
 */
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { URL, pathToFileURL } from "node:url";

const BASELINE_FILE = "supabase/schema-baseline.sql";
const SCHEMAS = ["public"];
// pg_dump >= 16 emite \restrict/\unrestrict com token aleatorio por execucao.
// Sem remover, o arquivo muda a cada dump e o --check nunca estabiliza.
const RESTRICT_LINE = /^\\(?:un)?restrict\b/;
// Dados de referencia (PLC-25): so tabelas de catalogo, nunca dado pessoal.
export const REFERENCE_FILE = "supabase/reference_data.sql";
export const REFERENCE_TABLES = [
  "sicoob_centrais",
  "sicoob_temas",
  "permissions",
  "role_permissions",
  "notification_templates",
  "category_icons",
];
// O cabecalho carrega a versao do servidor e a do pg_dump instalado. Duas maquinas
// com clientes diferentes gerariam arquivos diferentes sem mudanca de schema, entao
// as duas linhas ficam fora do baseline.
const VERSION_HEADER_LINE = /^-- Dumped (?:from database|by pg_dump) version /;

const SERVER_MAJOR_FALLBACK = 17;

/**
 * O host `db.<ref>.supabase.co` so publica registro AAAA (IPv6). Runner sem rota
 * IPv6 falha em `Network is unreachable` antes de autenticar -- foi o que derrubou
 * o cron de 15/12 e de 22/12/2026. O pooler `aws-1-<regiao>.pooler.supabase.com`
 * tem A e AAAA e encerra o TLS antes do Postgres (sem `sslmode=require` o libpq
 * aborta). Porta 5432 = session mode, que aceita `pg_dump` (transaction mode, 6543,
 * nao mantem o snapshot da sessao).
 */
const POOLER_HOST = /^db\.([a-z0-9]+)\.supabase\.co$/;
// O dashboard da Supabase mostra o pooler exato do projeto; quando o prefixo real
// nao for `aws-1-`, ele entra por aqui (secret, nao codigo).
const POOLER_PREFIX = process.env.SUPABASE_POOLER_PREFIX?.trim() || "";

function poolerUrl(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return url;
  }
  const match = POOLER_HOST.exec(parsed.hostname);
  if (!match) return url;
  const [, ref] = match;
  const region = ref.slice(0, 4);
  const user = parsed.username ? decodeURIComponent(parsed.username) : "";
  parsed.hostname = POOLER_PREFIX ? `${POOLER_PREFIX}.pooler.supabase.com` : `aws-1-${region}.pooler.supabase.com`;
  parsed.port = "5432";
  parsed.username = user.includes(".") ? user : `${user}.${ref}`;
  if (!parsed.searchParams.has("sslmode")) parsed.searchParams.set("sslmode", "require");
  return parsed.toString();
}

function connectivityError(output) {
  // Falha de rede nao e deriva: o CI precisa quebrar (nao passar) e a mensagem tem
  // que apontar a causa, nao mandar regenerar o baseline.
  if (!/(Network is unreachable|Connection refused|timeout expired|could not translate host name|no such host|address family not supported)/i.test(output)) {
    return null;
  }
  return new Error(
    `producao inalcancavel pela rede deste runner -- nao e deriva de schema: ${output.trim()}`,
  );
}

function serverMajor(url) {
  // pg_dump de major anterior ao servidor aborta com "server version mismatch", e o
  // de major superior muda detalhes do arquivo (ex.: 19 formata funcs de outro jeito),
  // o que faria o --check acusar divergencia sem mudanca de schema.
  const result = spawnSync("psql", ["-tAc", "SHOW server_version_num", url], { encoding: "utf8" });
  const num = Number((result.stdout || "").trim());
  return Number.isInteger(num) && num > 0 ? Math.floor(num / 10000) : null;
}

function findPgDump(url) {
  const wanted = serverMajor(url) ?? SERVER_MAJOR_FALLBACK;
  const base = "/usr/lib/postgresql";
  const versioned = [];
  if (existsSync(base)) {
    for (const dir of readdirSync(base)) {
      if (!/^\d+$/.test(dir)) continue;
      const candidate = join(base, dir, "bin", "pg_dump");
      if (existsSync(candidate)) versioned.push({ major: Number(dir), candidate });
    }
  }
  const exact = versioned.find((v) => v.major === wanted);
  if (exact) return exact.candidate;
  versioned.sort((a, b) => a.major - b.major);
  const newer = versioned.find((v) => v.major > wanted);
  return (newer ?? versioned[versioned.length - 1])?.candidate ?? "pg_dump";
}

function runDump(pgDump, args, url, out) {
  const attempt = [...args, "-f", out, url];
  const result = spawnSync(pgDump, attempt, { encoding: "utf8" });
  if (result.error) throw new Error(`${pgDump}: ${result.error.message}`);
  return result;
}

function dumpSchema(rawUrl) {
  const dir = mkdtempSync(join(tmpdir(), "schema-baseline-"));
  const out = join(dir, "schema.sql");
  const pgDump = findPgDump(rawUrl);
  const args = ["--schema-only", "--no-owner", "--no-privileges"];
  for (const schema of SCHEMAS) args.push(`--schema=${schema}`);

  try {
    let result = runDump(pgDump, args, rawUrl, out);
    const pooled = poolerUrl(rawUrl);
    if (result.status !== 0 && pooled !== rawUrl) {
      // Segunda tentativa pelo pooler: o host direto so tem IPv6.
      process.stderr.write(
        `aviso: falha ao conectar em ${new URL(rawUrl).hostname}; tentando o pooler ${new URL(pooled).hostname}\n`,
      );
      result = runDump(pgDump, args, pooled, out);
    }
    if (result.status !== 0) {
      const output = result.stderr || "";
      const network = connectivityError(output);
      if (network) throw network;
      throw new Error(`${pgDump} saiu com ${result.status}: ${output.trim()}`);
    }
    const raw = readFileSync(out, "utf8");
    return raw
      .split("\n")
      .filter((line) => !RESTRICT_LINE.test(line) && !VERSION_HEADER_LINE.test(line))
      .join("\n");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function summarize(sql) {
  const count = (needle) => sql.split("\n").filter((line) => line.startsWith(needle)).length;
  return {
    linhas: sql.split("\n").length,
    tabelas: count("CREATE TABLE"),
    funcoes: count("CREATE FUNCTION"),
    policies: count("CREATE POLICY"),
    triggers: count("CREATE TRIGGER"),
    indices: count("CREATE INDEX"),
    views: count("CREATE VIEW"),
  };
}

function firstDifference(a, b) {
  const left = a.split("\n");
  const right = b.split("\n");
  const limit = Math.max(left.length, right.length);
  for (let i = 0; i < limit; i += 1) {
    if (left[i] !== right[i]) {
      return {
        linha: i + 1,
        baseline: (left[i] ?? "<fim do arquivo>").slice(0, 160),
        producao: (right[i] ?? "<fim do arquivo>").slice(0, 160),
      };
    }
  }
  return null;
}

const CABECALHO_REFERENCIA = `-- PLC-25: dados de referencia do schema public.
-- Gerado por scripts/db/dump-schema-baseline.mjs. NAO edite a mao.
--
-- Tabelas: ${REFERENCE_TABLES.join(", ")}.
-- Restrito de proposito: nenhuma tabela com dado pessoal entra aqui.
-- Referencia e conferencia, nao migration aplicavel: \`--check\` compara este
-- arquivo com a producao e falha se divergir.`;

const INSERT_REFERENCIA = /^INSERT INTO public\.([a-z0-9_]+)\b/;

/**
 * Converte o dump das tabelas de referencia num arquivo estavel: linhas
 * ordenadas por tabela e por conteudo, token aleatorio \restrict removido e
 * cabecalho de versao fora. Reordenar o dump deixa o arquivo igual, senao o
 * --check nunca estabiliza.
 */
export function normalizarDadosDeReferencia(dump) {
  const porTabela = new Map(REFERENCE_TABLES.map((t) => [t, []]));
  for (const linha of String(dump ?? "").split("\n")) {
    const crua = linha.trim();
    if (RESTRICT_LINE.test(crua)) continue;
    if (/^--.*(Dumped by|Dumped from|restrict)/i.test(crua)) continue;
    const achado = INSERT_REFERENCIA.exec(crua);
    if (!achado) continue;
    if (!porTabela.has(achado[1])) continue;
    porTabela.get(achado[1]).push(crua.endsWith(";") ? crua : `${crua};`);
  }
  const partes = [CABECALHO_REFERENCIA];
  for (const tabela of REFERENCE_TABLES) {
    const linhas = porTabela.get(tabela).sort();
    partes.push(`-- ${tabela}: ${linhas.length} linha(s)`);
    partes.push(...linhas);
  }
  return `${partes.join("\n")}\n`;
}

function main() {
  const url = process.env.SUPABASE_DB_URL;
  if (!url) {
    console.error("SUPABASE_DB_URL nao definido — sem ele o script nao tem de onde ler o schema.");
    process.exit(2);
  }
  const check = process.argv.includes("--check");
  const sql = dumpSchema(url);
  const counts = summarize(sql);

  if (check) {
    if (!existsSync(BASELINE_FILE)) {
      console.error(`${BASELINE_FILE} nao existe — rode sem --check para gerar.`);
      process.exit(1);
    }
    const committed = readFileSync(BASELINE_FILE, "utf8");
    if (committed === sql) {
      console.log(
        `Baseline em sincronia: ${counts.tabelas} tabelas, ${counts.funcoes} funcoes, ` +
          `${counts.policies} policies, ${counts.triggers} triggers, ${counts.indices} indices.`,
      );
      return;
    }
    const diff = firstDifference(committed, sql);
    console.error("Producao divergiu de supabase/schema-baseline.sql.");
    if (diff) {
      console.error(`  primeira divergencia na linha ${diff.linha}`);
      console.error(`  baseline: ${diff.baseline}`);
      console.error(`  producao: ${diff.producao}`);
    }
    console.error("Regenere com o script e revise o diff antes de commitar.");
    process.exit(1);
  }

  writeFileSync(BASELINE_FILE, sql, "utf8");
  console.log(
    `Baseline gravado em ${BASELINE_FILE}: ${counts.tabelas} tabelas, ${counts.funcoes} funcoes, ` +
      `${counts.policies} policies, ${counts.triggers} triggers, ${counts.indices} indices, ` +
      `${counts.views} views (${counts.linhas} linhas).`,
  );
}

// Os testes importam este modulo: so roda quando chamado direto.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();