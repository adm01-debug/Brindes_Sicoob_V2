#!/usr/bin/env node
// Roda os cenários de tests/scenarios/*.mjs um database por arquivo.
//
// Os cenários compartilham o schema `public` do database de teste (cada um faz
// DROP TABLE/CREATE ROLE e aplica migrations), então em paralelo no MESMO
// database eles se atropelam: "tuple concurrently updated", "already exists",
// "invalid input value for enum app_role". Isolar cada arquivo num database
// próprio mantém o paralelismo e devolve o resultado real de cada cenário.
//
// Sem SICOOB_TEST_DATABASE_URL, roda o node --test normal: os arquivos se pulam
// sozinhos, como sempre fizeram.
import { spawn } from "node:child_process";
import { readdir } from "node:fs/promises";
import { resolve } from "node:path";
import pg from "pg";

const RAIZ = resolve(import.meta.dirname, "../..");
const DIR = resolve(RAIZ, "tests/scenarios");
const PREFIXO = "sicoob_cenario_";
const PARALELISMO = Math.max(1, Number(process.env.SICOOB_SCENARIOS_PARALLEL || 4));

const url = process.env.SICOOB_TEST_DATABASE_URL;

function rodarNodeTest(args, env = process.env) {
  return new Promise((ok) => {
    const filho = spawn(process.execPath, ["--test", ...args], { cwd: RAIZ, stdio: "inherit", env });
    filho.on("close", (code) => ok(code ?? 1));
    filho.on("error", () => ok(1));
  });
}

if (!url) {
  process.exit(await rodarNodeTest([`${DIR}/*.mjs`]));
}

const nomes = (await readdir(DIR)).filter((nome) => nome.endsWith(".mjs")).sort();
const arquivos = nomes.filter((nome) => nome.endsWith(".scenario.mjs"));
// Contratos estaticos: nao usam banco. Ficavam fora desta lista e nunca rodavam na CI.
const semBanco = nomes.filter((nome) => !nome.endsWith(".scenario.mjs") && !nome.startsWith("_"));

function urlDoBanco(base, banco) {
  const u = new URL(base);
  u.pathname = `/${banco}`;
  return u.toString();
}

async function limparAnteriores() {
  const admin = new pg.Client({ connectionString: url });
  await admin.connect();
  try {
    const { rows } = await admin.query(
      "SELECT datname FROM pg_database WHERE datname LIKE $1",
      [`${PREFIXO}%`],
    );
    for (const { datname } of rows) {
      // Database recém-criado só aceita desconexão se não houver sessão ativa.
      await admin.query(`DROP DATABASE IF EXISTS ${JSON.stringify(datname)} WITH (FORCE)`).catch(() => {});
    }
  } finally {
    await admin.end();
  }
}

// Papeis sao do cluster, nao do database: isolamento por arquivo nao impede
// que dois cenarios paralelos tentem criar o mesmo papel e um caia no 23505 de
// pg_authid_rolname_index. Criar aqui, uma vez, torna o CREATE ROLE do cenario
// um no-op e elimina a corrida.
async function garantirPapeisDoCluster() {
  const admin = new pg.Client({ connectionString: url });
  await admin.connect();
  try {
    await admin.query(`
      DO $do$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon NOLOGIN; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role NOLOGIN; END IF;
      END $do$;
    `);
  } finally {
    await admin.end();
  }
}

await limparAnteriores();
await garantirPapeisDoCluster();

const { SICOOB_TEST_DATABASE_URL: _banco, ...ambienteSemBanco } = process.env;
const contratosFalharam = (await rodarNodeTest(semBanco.map((nome) => resolve(DIR, nome)), ambienteSemBanco)) !== 0;

let falhas = 0;
let indice = 0;

async function trabalhar() {
  while (indice < arquivos.length) {
    const nome = arquivos[indice++];
    const banco = `${PREFIXO}${nome.replace(/[^a-z0-9]+/gi, "_").replace(/\.scenario_mjs$/, "").slice(0, 40)}`;
    const admin = new pg.Client({ connectionString: url });
    await admin.connect();
    try {
      await admin.query(`DROP DATABASE IF EXISTS ${JSON.stringify(banco)} WITH (FORCE)`);
      await admin.query(`CREATE DATABASE ${JSON.stringify(banco)}`);
    } finally {
      await admin.end();
    }
    process.stdout.write(`\n===== ${nome} -> ${banco}\n`);
    const codigo = await rodarNodeTest([resolve(DIR, nome)], {
      ...process.env,
      SICOOB_TEST_DATABASE_URL: urlDoBanco(url, banco),
    });
    if (codigo !== 0) falhas += 1;
    const limpeza = new pg.Client({ connectionString: url });
    await limpeza.connect();
    try {
      await limpeza.query(`DROP DATABASE IF EXISTS ${JSON.stringify(banco)} WITH (FORCE)`).catch(() => {});
    } finally {
      await limpeza.end();
    }
  }
}

await Promise.all(Array.from({ length: Math.min(PARALELISMO, arquivos.length) }, trabalhar));

console.log(`\nCenários: ${arquivos.length} arquivo(s), ${falhas} com falha.`);
console.log(`Contratos sem banco: ${semBanco.length} arquivo(s), ${contratosFalharam ? "com falha" : "sem falha"}.`);
process.exit(falhas === 0 && !contratosFalharam ? 0 : 1);
