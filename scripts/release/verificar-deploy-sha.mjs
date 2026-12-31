// PLA-T039 — o deploy do frontend fica amarrado ao SHA, e o que está no ar e
// conferivel sozinho.
//
// O que ja existia: `scripts/release/build-version.mjs` grava o SHA do commit em
// `version.json` e em `<meta name="build-sha">`, e
// `gerar-manifesto-ambientes.mjs --conferir` compara o manifesto com o checkout.
//
// O que faltava: nada rodava isso. Medido em 27/12/2026, o manifesto gravado
// apontava `e90d778fd` (12/12) enquanto a main estava em outro SHA ha semanas —
// e o `--conferir` ninguem executava, entao a deriva passava muda.
//
// Este script compara o SHA que PRODUCAO declara ter servido (`/version.json`)
// com o SHA esperado. Ele nao grava nada: serve para CI e para conferencia manual.
//
//   node scripts/release/verificar-deploy-sha.mjs                    # espera o HEAD do git
//   node scripts/release/verificar-deploy-sha.mjs --esperado <sha>   # espera um SHA explicito
//   node scripts/release/verificar-deploy-sha.mjs --url <url>        # outro ambiente
//
// Saida: 0 quando o no ar == esperado; 1 quando diverge ou a leitura falha.

import { execFileSync } from "node:child_process";

const URL_PADRAO = "https://brindes-sicoob-v2.vercel.app/version.json";
const SHA_HEX = /^[0-9a-f]{7,40}$/i;

export function argumento(nome, argv = process.argv.slice(2)) {
  const i = argv.indexOf(nome);
  return i >= 0 && typeof argv[i + 1] === "string" ? argv[i + 1] : null;
}

function shaDoCheckout() {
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

/**
 * Compara o SHA servido com o esperado.
 * Aceita prefixo curto de 7+ hex, que e o que o `/version.json` traz em `shaCurto`.
 * (O campo foi medido em producao em 27/12/2026: `sha`, `shaCurto`, `ref`, `origem`, `construidoEm`.)
 */
export function compararSha(servido, esperado) {
  const problemas = [];
  if (!servido || !SHA_HEX.test(String(servido))) {
    problemas.push(`producao nao informou um SHA valido (recebido: ${servido ?? "vazio"})`);
    return problemas;
  }
  if (!esperado || !SHA_HEX.test(String(esperado))) {
    problemas.push(`SHA esperado invalido (recebido: ${esperado ?? "vazio"})`);
    return problemas;
  }
  const a = String(servido).toLowerCase();
  const b = String(esperado).toLowerCase();
  const menor = Math.min(a.length, b.length);
  if (menor < 7 || a.slice(0, menor) !== b.slice(0, menor)) {
    problemas.push(`producao serve ${a.slice(0, 7)} mas o esperado e ${b.slice(0, 7)}`);
  }
  return problemas;
}

async function principal() {
  const url = argumento("--url") ?? URL_PADRAO;
  const esperado = argumento("--esperado") ?? shaDoCheckout();

  let corpo;
  try {
    const resposta = await fetch(url, {
      headers: { "cache-control": "no-cache", "user-agent": "brindes-sicoob-v2/ci" },
      signal: AbortSignal.timeout(20_000),
    });
    if (!resposta.ok) {
      console.error(`ERRO: ${url} respondeu HTTP ${resposta.status}`);
      process.exit(1);
    }
    corpo = await resposta.json();
  } catch (erro) {
    console.error(`ERRO: nao foi possivel ler ${url}: ${erro instanceof Error ? erro.message : erro}`);
    process.exit(1);
  }

  const servido = corpo?.sha ?? corpo?.shaCurto ?? corpo?.sha_curto ?? null;
  const problemas = compararSha(servido, esperado);
  if (problemas.length > 0) {
    for (const p of problemas) console.error(`ERRO: ${p}`);
    console.error(`Manifesto versionado: docs/execucao/manifesto-ambientes.json (regenere apos o deploy).`);
    process.exit(1);
  }
  console.log(`producao serve ${String(servido).slice(0, 7)}, conforme o esperado (${String(esperado).slice(0, 7)})`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  principal().catch((erro) => {
    console.error(erro instanceof Error ? erro.message : erro);
    process.exit(1);
  });
}
