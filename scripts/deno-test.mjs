// scripts/deno-test.mjs
//
// QA-09: roda a suite Deno inteira das Edge Functions com glob, em vez da
// lista à mão que existia no ci.yml (6 arquivos de 51).
//
// Três categorias, por convenção de nome:
//   * integração  -> `*.e2e.test.ts`, `*.integration.test.ts`
//   * ambiente    -> arquivos que leem variável de ambiente obrigatória
//                    (SUPABASE_URL etc.). NÃO rodam no CI: apontariam para o
//                    projeto de verdade.
//   * unitário    -> todo o resto; é o que o CI executa.
//
// `--integracao` inclui a categoria de integração (precisa de stack alinhada,
// usada localmente ou no job sob a label `deno-integration`).

import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const RAIZ = "supabase/functions";
const GLOBS_INTEGRACAO = [/\.e2e\.test\.ts$/, /\.integration\.test\.ts$/];
// Arquivos que recusam ambiente de desenvolvimento e exigem projeto real,
// ou que só fazem sentido com a stack publicada.
const EXCLUIDOS_SEMPRE = [
  // O servidor MCP tem deno.json próprio e é conferido por `deno check`.
  /[\\/]mcp-server[\\/]/,
  // Sondas contra a função publicada: dependem de URL/segredo de produção.
  /external-db-bridge[\\/](singleton|performance|lightweightSelect\.e2e)\.test\.ts$/,
  /crm-db-bridge[\\/](breaker-status|creds_health|diag|ping)\.test\.ts$/,
];
// Indicadores de teste que depende de ambiente real.
const INDICADORES_DE_AMBIENTE = [
  "SUPABASE_SERVICE_ROLE_KEY",
  "EXTERNAL_SUPABASE_URL",
];

function percorrer(dir, saida = []) {
  for (const entrada of readdirSync(dir)) {
    if (entrada === "node_modules" || entrada.startsWith(".")) continue;
    const caminho = join(dir, entrada);
    if (statSync(caminho).isDirectory()) percorrer(caminho, saida);
    else if (entrada.endsWith(".test.ts") || entrada.endsWith("_test.ts")) saida.push(caminho);
  }
  return saida;
}

export function classificar(arquivos) {
  const unitarios = [];
  const integracao = [];
  const ambiente = [];
  for (const arquivo of arquivos) {
    if (EXCLUIDOS_SEMPRE.some((re) => re.test(arquivo))) continue;
    if (GLOBS_INTEGRACAO.some((re) => re.test(arquivo))) {
      integracao.push(arquivo);
      continue;
    }
    // Lê o conteúdo: um teste que monta a URL real da função sai do CI.
    const conteudo = readFileSync(arquivo, "utf8");
    if (INDICADORES_DE_AMBIENTE.some((marca) => conteudo.includes(marca))) {
      ambiente.push(arquivo);
      continue;
    }
    unitarios.push(arquivo);
  }
  return { unitarios: unitarios.sort(), integracao: integracao.sort(), ambiente: ambiente.sort() };
}

function rodar(arquivos) {
  if (arquivos.length === 0) return;
  execFileSync("deno", ["test", "--no-config", "--allow-all", ...arquivos], { stdio: "inherit" });
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, "/")}` || process.argv[1]?.endsWith("deno-test.mjs")) {
  const incluirIntegracao = process.argv.includes("--integracao");
  const classes = classificar(percorrer(RAIZ));
  console.log(
    `[deno-test] unitários: ${classes.unitarios.length} · integração: ${classes.integracao.length} (${incluirIntegracao ? "incluída" : "fora"}) · ambiente: ${classes.ambiente.length} (sempre fora)`,
  );
  if (classes.ambiente.length) {
    console.log(`[deno-test] dependem de ambiente real: ${classes.ambiente.join(", ")}`);
  }
  rodar(classes.unitarios);
  if (incluirIntegracao) rodar(classes.integracao);
}