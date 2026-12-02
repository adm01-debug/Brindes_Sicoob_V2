// Identidade do artefato servido: de qual commit saiu o bundle que está no ar.
// PLA-T039: antes disto, nada no artefato publicado identificava o commit, então
// nenhuma evidência de deploy do front era verificável — banco novo com tela
// antiga passava sem ser detectado.
//
// Nada aqui é segredo: o repositório é público e o SHA do commit também.

import { execFileSync } from "node:child_process";

const SHA_HEX = /^[0-9a-f]{7,40}$/i;

/** Lê a variável sem deixar string vazia virar valor válido. */
function env(nome) {
  const valor = process.env[nome];
  return typeof valor === "string" && valor.trim() !== "" ? valor.trim() : null;
}

function shaDoGit() {
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf8",
      timeout: 5000,
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return null;
  }
}

function refDoGit() {
  try {
    return execFileSync("git", ["rev-parse", "--abbrev-ref", "HEAD"], {
      encoding: "utf8",
      timeout: 5000,
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return null;
  }
}

/**
 * Resolve a identidade do build na ordem em que a informação é confiável:
 * Vercel (publicador oficial) > GitHub Actions > git local > desconhecido.
 *
 * `origem` é parte do resultado de propósito: "desconhecido" num artefato
 * publicado é sinal de build fora do fluxo oficial, não detalhe cosmético.
 */
export function resolveBuildVersion({ agora = () => new Date() } = {}) {
  const candidatos = [
    { origem: "vercel", sha: env("VERCEL_GIT_COMMIT_SHA"), ref: env("VERCEL_GIT_COMMIT_REF") },
    { origem: "github-actions", sha: env("GITHUB_SHA"), ref: env("GITHUB_REF_NAME") },
    { origem: "git-local", sha: shaDoGit(), ref: refDoGit() },
  ];

  const escolhido = candidatos.find((c) => c.sha && SHA_HEX.test(c.sha));
  const sha = escolhido ? escolhido.sha.toLowerCase() : "desconhecido";

  return {
    sha,
    shaCurto: sha === "desconhecido" ? "desconhecido" : sha.slice(0, 9),
    ref: escolhido?.ref ?? "desconhecido",
    origem: escolhido?.origem ?? "desconhecido",
    construidoEm: agora().toISOString(),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  process.stdout.write(`${JSON.stringify(resolveBuildVersion(), null, 2)}\n`);
}
