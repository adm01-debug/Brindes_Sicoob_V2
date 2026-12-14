#!/usr/bin/env node
// W027 (PLC-08): a checagem do artefato de producao vivia inline no
// `.github/workflows/ci.yml` e so podia ser executada depois de um build completo
// dentro do runner. Como script, roda tambem na maquina do desenvolvedor sobre um
// `dist/` que ja exista (`node scripts/qa/check-dist-clean.mjs`) e o workflow passa
// a ser so a invocacao — mesmo comportamento, mesma mensagem de erro.

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const MARCADOR_DEMO = "Demonstração local · dados fictícios";
const PREFIXO_PRODUTOS_FICTICIOS = /^produtos-grid-v1/;

const raiz = resolve(process.argv[2] ?? "dist");

function listarArquivos(dir) {
  const saida = [];
  for (const entrada of readdirSync(dir, { withFileTypes: true })) {
    const caminho = join(dir, entrada.name);
    if (entrada.isDirectory()) saida.push(...listarArquivos(caminho));
    else saida.push(caminho);
  }
  return saida;
}

function main() {
  if (!existsSync(raiz) || !statSync(raiz).isDirectory()) {
    console.error(`Artefato de producao ausente: ${raiz} (rode 'npm run build' antes).`);
    return 2;
  }

  const arquivos = listarArquivos(raiz);
  const falhas = [];

  for (const arquivo of arquivos.filter((a) => a.endsWith(".js"))) {
    if (readFileSync(arquivo, "utf8").includes(MARCADOR_DEMO)) {
      falhas.push(`A demonstracao local foi incluida no artefato de producao: ${arquivo}`);
    }
  }

  for (const arquivo of arquivos) {
    if (PREFIXO_PRODUTOS_FICTICIOS.test(arquivo.split("/").pop() ?? "")) {
      falhas.push(`Ativo com produtos ficticios incluido no artefato de producao: ${arquivo}`);
    }
  }

  if (falhas.length > 0) {
    for (const falha of falhas) console.error(falha);
    return 1;
  }
  console.log(`Artefato de producao limpo: ${raiz}`);
  return 0;
}

process.exit(main());