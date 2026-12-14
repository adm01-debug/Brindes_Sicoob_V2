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

const BASELINE_FILE = "supabase/schema-baseline.sql";
const SCHEMAS = ["public"];
// pg_dump >= 16 emite \restrict/\unrestrict com token aleatorio por execucao.
// Sem remover, o arquivo muda a cada dump e o --check nunca estabiliza.
const RESTRICT_LINE = /^\\(?:un)?restrict\b/;
// O cabecalho carrega a versao do servidor e a do pg_dump instalado. Duas maquinas
// com clientes diferentes gerariam arquivos diferentes sem mudanca de schema, entao
// as duas linhas ficam fora do baseline.
const VERSION_HEADER_LINE = /^-- Dumped (?:from database|by pg_dump) version /;

const SERVER_MAJOR_FALLBACK = 17;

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

function dumpSchema(url) {
  const dir = mkdtempSync(join(tmpdir(), "schema-baseline-"));
  const out = join(dir, "schema.sql");
  const pgDump = findPgDump(url);
  const args = ["--schema-only", "--no-owner", "--no-privileges"];
  for (const schema of SCHEMAS) args.push(`--schema=${schema}`);
  args.push("-f", out, url);

  const result = spawnSync(pgDump, args, { encoding: "utf8" });
  try {
    if (result.error) throw new Error(`${pgDump}: ${result.error.message}`);
    if (result.status !== 0) {
      throw new Error(`${pgDump} saiu com ${result.status}: ${(result.stderr || "").trim()}`);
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

main();