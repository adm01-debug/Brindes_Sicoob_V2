// Publicador único (QA-40).
//
// O mesmo loop vive aqui e não num `for` dentro do YAML: a lista vem de
// `requiredFunctions` (uma fonte), cada função é publicada isoladamente e a
// falha de uma não deixa as seguintes sem publicar — o relatório final diz
// exatamente o que subiu e o que não subiu, e o job reprova.
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { requiredFunctions, verifyPublishedFunctions } from "../ci/verify-supabase-functions-published.mjs";

export function argumento(nome, padrao) {
  const indice = process.argv.indexOf("--" + nome);
  return indice === -1 ? padrao : process.argv[indice + 1];
}

export async function publicarFuncoes({
  funcoes = requiredFunctions,
  projeto,
  executar = (slug) =>
    spawnSync("supabase", ["functions", "deploy", slug, "--project-ref", projeto], {
      stdio: "inherit",
      env: process.env,
    }),
  log = console.log,
} = {}) {
  const falhas = [];
  for (const slug of funcoes) {
    log("[publicar] " + slug);
    const resultado = executar(slug);
    if (resultado.status !== 0) falhas.push(slug);
  }
  log(JSON.stringify({ total: funcoes.length, falhas }, null, 2));
  return falhas;
}

export function conferirAntesDepois(antes, depois) {
  verifyPublishedFunctions(
    JSON.parse(readFileSync(antes, "utf8")),
    JSON.parse(readFileSync(depois, "utf8")),
  );
}

async function principal() {
  const projeto = argumento("projeto", process.env.SUPABASE_PROJECT_ID);
  const antes = argumento("antes");
  const depois = argumento("depois");
  if (!projeto) throw new Error("Informe --projeto (ou SUPABASE_PROJECT_ID).");
  const falhas = await publicarFuncoes({ projeto });
  if (falhas.length) throw new Error("Funções não publicadas: " + falhas.join(", "));
  if (antes && depois) {
    const saida = spawnSync(
      "npx",
      ["functions", "list", "--project-ref", projeto, "--output-format", "json"],
      { encoding: "utf8", env: process.env },
    );
    if (saida.status !== 0) throw new Error("Falha ao listar funções após a publicação.");
    writeFileSync(depois, saida.stdout);
    conferirAntesDepois(antes, depois);
    console.log("Versões conferidas contra a lista anterior.");
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await principal();
}
