#!/usr/bin/env node
/**
 * EDG-54: verificador do inventario de segredos.
 *
 * Compara o que as Edge Functions leem de fato (`Deno.env.get("...")` estatico em
 * supabase/functions) com a tabela de `docs/secrets.md`. Segredo novo lido sem
 * documentacao (ou documentado sem leitor) quebra o build: e o unico jeito de
 * descobrir uma integracao sem credencial antes de producao.
 *
 * Uso: node scripts/check-secrets-inventory.mjs [--json]
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const RAIZ = process.cwd();
const FUNCOES = join(RAIZ, "supabase", "functions");
const DOC = join(RAIZ, "docs", "secrets.md");
const SAIDA_JSON = process.argv.includes("--json");

/**
 * Nomes que existem na doc mas nao tem `Deno.env.get("...")` literal:
 * chegam por leitura dinamica, por helper com nome em variavel, pelo front ou
 * pelo Supabase Vault. Documentados de proposito.
 */
const SEM_LEITOR_LITERAL = new Set([
  "GITHUB_PAT",
  "ELEVENLABS_API_KEY",
  "EXTERNAL_SUPABASE_URL",
  "EXTERNAL_SUPABASE_SERVICE_KEY",
  "VAPID_PUBLIC_KEY",
  "VAPID_PRIVATE_KEY",
  "VAPID_SUBJECT",
  "VITE_VAPID_PUBLIC_KEY",
  "WEBHOOK_HMAC_SECRET",
  "WEBHOOK_DISPATCHER_SECRET",
  "N8N_PRODUCT_WEBHOOK_SECRET",
  "VITE_CRM_BRIDGE_URL",
  "VITE_EXTERNAL_DB_URL",
  "TEST_USER_JWT",
  // lido por `envValue("SCHEDULED_REPORT_FROM")` em _shared/scheduled-report-email.ts:
  // o helper indireta `Deno.env.get`/`process.env` para o mesmo codigo rodar no vitest.
  "SCHEDULED_REPORT_FROM",
  // nomes canônicos resolvidos por `_shared/credentials.ts` (linha 471: nome
  // canônico; linha 494: aliases como CRM_SUPABASE_*). Chegam por variável.
  "EXTERNAL_CRM_URL",
  "EXTERNAL_CRM_SERVICE_ROLE_KEY",
  "EXTERNAL_CRM_ANON_KEY",
  "EXTERNAL_PROMOBRIND_URL",
  "EXTERNAL_PROMOBRIND_SERVICE_ROLE_KEY",
  "EXTERNAL_PROMOBRIND_ANON_KEY",
]);

/** Consumidos por scripts de CI, E2E ou RLS — nunca por uma Edge Function. */
const CONSUMIDOS_FORA_DAS_EDGES = new Set([
  "E2E_ADMIN_EMAIL",
  "E2E_ADMIN_PASSWORD",
  "E2E_USER_EMAIL",
  "E2E_USER_PASSWORD",
  "E2E_VIEWER_EMAIL",
  "LHCI_GITHUB_APP_TOKEN",
  "RLS_TEST_PRIVATE_QUOTE_B_ID",
  "RLS_TEST_USER_A_EMAIL",
  "RLS_TEST_USER_B_EMAIL",
  "SUPABASE_DB_URL",
]);

/**
 * Lidos no codigo e mantidos pelo runtime do Supabase ou pelo build do front:
 * nao precisam de linha propria porque documentar o valor seria expor o que ja
 * e automatico. A doc cita o grupo ("varias"), nao cada nome.
 */
const AUTOMATICOS = new Set([
  "SUPABASE_URL",
  "SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "VITE_SUPABASE_URL",
  "VITE_SUPABASE_PUBLISHABLE_KEY",
  "APP_ORIGIN",
  "RP_ID",
  "RP_ORIGINS",
]);

function arquivosTs(diretorio) {
  const achados = [];
  for (const entrada of readdirSync(diretorio)) {
    const caminho = join(diretorio, entrada);
    if (statSync(caminho).isDirectory()) achados.push(...arquivosTs(caminho));
    else if (caminho.endsWith(".ts")) achados.push(caminho);
  }
  return achados;
}

function segredosLidos() {
  const porNome = new Map();
  const padrao = /Deno\.env\.get\(\s*["']([A-Z0-9_]+)["']/g;
  for (const arquivo of arquivosTs(FUNCOES)) {
    const texto = readFileSync(arquivo, "utf8");
    for (const achado of texto.matchAll(padrao)) {
      const nome = achado[1];
      if (!porNome.has(nome)) porNome.set(nome, new Set());
      porNome.get(nome).add(relative(RAIZ, arquivo).replaceAll("\\", "/"));
    }
  }
  return porNome;
}

function segredosDocumentados() {
  const texto = readFileSync(DOC, "utf8");
  const inicio = texto.indexOf("## Lidos pelas edge functions");
  if (inicio < 0) throw new Error("docs/secrets.md sem a secao 'Lidos pelas edge functions'");
  const secao = texto.slice(inicio);
  const nomes = new Set();
  for (const linha of secao.split("\n")) {
    if (!linha.startsWith("|")) continue;
    const primeiraCelula = linha.split("|")[1] ?? "";
    for (const achado of primeiraCelula.matchAll(/`([A-Z0-9_]+)`/g)) {
      const nome = achado[1];
      // Linhas de grupo usam abreviação ("`SICOOB_TEST_EMAIL_CENTRAL` / `_GESTOR`");
      // o nome completo está sempre na primeira coluna de alguma linha.
      if (nome.startsWith("_") || nome.endsWith("_")) continue;
      nomes.add(nome);
    }
  }
  return nomes;
}

const lidos = segredosLidos();
const documentados = segredosDocumentados();

const semDocumentacao = [...lidos.keys()]
  .filter((nome) => !documentados.has(nome) && !AUTOMATICOS.has(nome))
  .sort();

const semLeitor = [...documentados]
  .filter((nome) => !lidos.has(nome) && !SEM_LEITOR_LITERAL.has(nome) && !CONSUMIDOS_FORA_DAS_EDGES.has(nome))
  .sort();

if (SAIDA_JSON) {
  console.log(JSON.stringify({
    lidos: lidos.size,
    documentados: documentados.size,
    sem_documentacao: semDocumentacao.map((nome) => ({ nome, arquivos: [...lidos.get(nome)] })),
    sem_leitor: semLeitor,
  }, null, 2));
} else {
  console.log(`Inventario de segredos: ${lidos.size} lidos no codigo, ${documentados.size} na tabela de docs/secrets.md`);
  if (semDocumentacao.length > 0) {
    console.error("\nLidos e NAO documentados (documentar em docs/secrets.md):");
    for (const nome of semDocumentacao) {
      console.error(`  - ${nome}  (${[...lidos.get(nome)].slice(0, 3).join(", ")})`);
    }
  }
  if (semLeitor.length > 0) {
    console.error("\nDocumentados e SEM leitor (remover da doc ou ligar no codigo):");
    for (const nome of semLeitor) console.error(`  - ${nome}`);
  }
  if (semDocumentacao.length === 0 && semLeitor.length === 0) {
    console.log("\nInventario consistente.");
  }
}

process.exit(semDocumentacao.length === 0 && semLeitor.length === 0 ? 0 : 1);