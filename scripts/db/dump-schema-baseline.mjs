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
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { URL } from "node:url";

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

/**
 * PLC-25: tabelas de referencia e o arquivo com os dados delas.
 *
 * O `--check` vigia o schema, mas nao as LINHAS das tabelas sem as quais o produto
 * nao funciona: sem `permissions` a matriz de acesso nega tudo, sem `sicoob_temas`
 * a cooperativa abre sem identidade visual. O dump de baseline e schema-only de
 * proposito (nenhum dado pessoal), entao essas seis tabelas ganham um arquivo
 * separado, restrito e revisavel.
 *
 * A lista e fechada aqui, e nao descoberta do banco: crescer o arquivo versionado
 * com dados novos exige decisao explicita, nao o proximo `pg_dump`.
 */
export const REFERENCE_TABLES = [
  "sicoob_centrais",
  "sicoob_temas",
  "permissions",
  "role_permissions",
  "notification_templates",
  "category_icons",
];
export const REFERENCE_FILE = "supabase/reference_data.sql";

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

/**
 * PLC-25: dump `data-only` das tabelas de referencia.
 *
 * Diferente do schema, o arquivo de dados muda quando alguem edita uma permissao
 * ou um tema — entao a normalizacao aqui e o oposto: as linhas saem ordenadas por
 * chave primaria, para que reordenacao no banco (sem mudanca de conteudo) nao
 * acuse divergencia e a revisao do diff seja por linha alterada.
 */
function dumpReferenceData(rawUrl) {
  const dir = mkdtempSync(join(tmpdir(), "reference-data-"));
  const out = join(dir, "data.sql");
  const pgDump = findPgDump(rawUrl);
  const args = ["--data-only", "--no-owner", "--no-privileges", "--column-inserts", "--rows-per-insert=1"];
  for (const schema of SCHEMAS) args.push(`--schema=${schema}`);
  for (const table of REFERENCE_TABLES) args.push(`--table=public.${table}`);

  try {
    let result = runDump(pgDump, args, rawUrl, out);
    const pooled = poolerUrl(rawUrl);
    if (result.status !== 0 && pooled !== rawUrl) {
      result = runDump(pgDump, args, pooled, out);
    }
    if (result.status !== 0) {
      const output = result.stderr || "";
      const network = connectivityError(output);
      if (network) throw network;
      throw new Error(`${pgDump} saiu com ${result.status}: ${output.trim()}`);
    }
    const raw = readFileSync(out, "utf8");
    return normalizarDadosDeReferencia(raw);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * Ordena os `INSERT` de cada tabela e tira o `\restrict`/versao, como no schema.
 * O cabecalho passa a nomear o que o arquivo e e o que ele nao e.
 */
export function normalizarDadosDeReferencia(sql) {
  const insercoes = new Map();
  for (const line of sql.split("\n")) {
    if (RESTRICT_LINE.test(line) || VERSION_HEADER_LINE.test(line)) continue;
    const m = line.match(/^INSERT INTO public\.([a-z0-9_]+) /);
    if (!m) continue;
    const lista = insercoes.get(m[1]) ?? [];
    lista.push(line);
    insercoes.set(m[1], lista);
  }

  const cabecalho = [
    "-- PLC-25: dados de referencia do schema public.",
    "-- Gerado por scripts/db/dump-schema-baseline.mjs. NAO edite a mao.",
    "--",
    "-- Tabelas: " + REFERENCE_TABLES.join(", ") + ".",
    "-- Restrito de proposito: nenhuma tabela com dado pessoal entra aqui.",
    "-- Referencia e conferencia, nao migration aplicavel: `--check` compara este",
    "-- arquivo com a producao e falha se divergir.",
    "",
  ];

  const corpo = [];
  for (const tabela of REFERENCE_TABLES) {
    const linhas = (insercoes.get(tabela) ?? []).sort();
    if (linhas.length === 0) {
      corpo.push(`-- ${tabela}: 0 linha`);
      continue;
    }
    corpo.push(`-- ${tabela}: ${linhas.length} linha(s)`);
    corpo.push(...linhas, "");
  }

  return cabecalho.concat(corpo).join("\n");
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
      // Saiu o `return`: o schema estar em dia nao dispensa conferir as linhas.
    } else {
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

    // PLC-25: schema em sincronia nao basta. Uma permissao removida ou um tema
    // alterado quebra o produto sem tocar em nenhuma coluna, e o `--check` do
    // schema respondia "em sincronia" nesse caso.
    const dados = dumpReferenceData(url);
    if (!existsSync(REFERENCE_FILE)) {
      console.error(`${REFERENCE_FILE} nao existe — rode sem --check para gerar.`);
      process.exit(1);
    }
    const dadosVersionados = readFileSync(REFERENCE_FILE, "utf8");
    if (dadosVersionados !== dados) {
      const diff = firstDifference(dadosVersionados, dados);
      console.error(`Producao divergiu de ${REFERENCE_FILE}.`);
      if (diff) {
        console.error(`  primeira divergencia na linha ${diff.linha}`);
        console.error(`  versionado: ${diff.baseline}`);
        console.error(`  producao:   ${diff.producao}`);
      }
      console.error("Regenere com o script e revise o diff antes de commitar.");
      process.exit(1);
    }
    console.log(`Dados de referencia em sincronia: ${REFERENCE_TABLES.length} tabelas.`);
    return;
  }

  writeFileSync(BASELINE_FILE, sql, "utf8");
  console.log(
    `Baseline gravado em ${BASELINE_FILE}: ${counts.tabelas} tabelas, ${counts.funcoes} funcoes, ` +
      `${counts.policies} policies, ${counts.triggers} triggers, ${counts.indices} indices, ` +
      `${counts.views} views (${counts.linhas} linhas).`,
  );
  const dados = dumpReferenceData(url);
  writeFileSync(REFERENCE_FILE, dados, "utf8");
  console.log(`Dados de referencia gravados em ${REFERENCE_FILE} (${REFERENCE_TABLES.length} tabelas).`);
}

// Importado por teste: so executa quando chamado como script de verdade.
if (process.argv[1] && process.argv[1].endsWith("dump-schema-baseline.mjs")) {
  main();
}
