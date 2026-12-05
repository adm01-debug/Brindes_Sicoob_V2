#!/usr/bin/env node
/**
 * Ratchet de cobertura (QA-01).
 *
 * O gate de 80% do `vitest.config.ts` vale para 9 arquivos críticos. Fora
 * deles a cobertura global é medida, mas não vigiada — e regride em silêncio.
 * Medido em 04/12/2026: 24,38% statements / 26,29% lines.
 *
 * Este script trava o patamar atual (com folga para ruído de execução) e
 * falha quando a cobertura cai abaixo dele. O `--update` só pode subir.
 *
 * Uso:
 *   node scripts/coverage-ratchet.mjs           # confere
 *   node scripts/coverage-ratchet.mjs --update  # sobe o piso para o medido
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const BASELINE_PATH = "scripts/coverage-baseline.json";
const SUMMARY_PATH = "coverage/coverage-summary.json";
// Ruído entre execuções (testes condicionais, ordem de módulos no v8).
const TOLERANCIA = 1.0;
const METRICAS = ["statements", "branches", "functions", "lines"];

function lerResumo() {
  if (!existsSync(SUMMARY_PATH)) {
    console.error(
      `[coverage-ratchet] ${SUMMARY_PATH} não encontrado. ` +
        "Rode `npm run test:coverage` antes.",
    );
    process.exit(2);
  }
  return JSON.parse(readFileSync(SUMMARY_PATH, "utf8")).total;
}

function carregarBaseline() {
  if (!existsSync(BASELINE_PATH)) return null;
  return JSON.parse(readFileSync(BASELINE_PATH, "utf8"));
}

const medido = lerResumo();
const atual = Object.fromEntries(METRICAS.map((m) => [m, medido[m].pct]));
const atualizar = process.argv.includes("--update");
const baseline = carregarBaseline();

if (!baseline || atualizar) {
  const novo = {};
  for (const m of METRICAS) {
    const pisoAnterior = baseline ? baseline[m] : 0;
    // `--update` nunca rebaixa: o piso só sobe.
    novo[m] = Math.max(pisoAnterior ?? 0, Number((atual[m] - TOLERANCIA).toFixed(2)));
  }
  writeFileSync(
    BASELINE_PATH,
    JSON.stringify(
      {
        _comentario:
          "Piso de cobertura global. Só sobe — atualizado por scripts/coverage-ratchet.mjs --update.",
        medidoEm: new Date().toISOString().slice(0, 10),
        medidaAtual: Object.fromEntries(METRICAS.map((m) => [m, Number(atual[m].toFixed(2))])),
        piso: novo,
      },
      null,
      2,
    ) + "\n",
  );
  console.log(`[coverage-ratchet] baseline gravado: ${JSON.stringify(novo)}`);
  process.exit(0);
}

const falhas = METRICAS.filter((m) => atual[m] + 1e-9 < baseline.piso[m]);

if (falhas.length > 0) {
  console.error("[coverage-ratchet] cobertura regrediu:");
  for (const m of falhas) {
    console.error(
      `  ${m}: medido ${atual[m].toFixed(2)}% < piso ${baseline.piso[m]}%`,
    );
  }
  console.error(
    "\nCubra o código novo ou, se a queda for esperada, rode " +
      "`node scripts/coverage-ratchet.mjs --update` (o piso não desce).",
  );
  process.exit(1);
}

console.log(
  `[coverage-ratchet] ok — ${METRICAS.map((m) => `${m} ${atual[m].toFixed(2)}%`).join(", ")}`,
);
