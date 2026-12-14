#!/usr/bin/env node
/**
 * check-edge-structured-logging.mjs
 * ----------------------------------------------------------------
 * Gate de CI: garante que TODA nova edge function adote o logger
 * estruturado SSOT (`createStructuredLogger`) declarado em
 * `supabase/functions/_shared/structured-logger.ts`.
 *
 * Estratégia:
 *  - Mantém uma allowlist (`LEGACY_ALLOWLIST`) com as edges legadas
 *    que ainda não foram migradas. NÃO acrescentar nada novo aqui.
 *  - Para QUALQUER edge function que NÃO esteja na allowlist o gate
 *    falha se `index.ts` não chamar o logger ou wrapper importado.
 *  - Garante também que a allowlist não cresça (snapshot count).
 *
 * Saída:
 *  - exit 0 → ok.
 *  - exit 1 → violações listadas em stderr.
 */

import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";
import { hasStructuredLogging, isReviewedInactiveEndpoint } from "./lib/edge-logging-contract.mjs";

const FN_ROOT = "supabase/functions";

// ✅ PLC-36 concluído em 2026-04-28: allowlist vazia, snapshot zerado.
// NÃO ADICIONAR novas entradas — toda edge nova precisa nascer com o logger SSOT.
// (Se uma edge realmente precisar de exceção, abra PR com justificativa técnica e suba SNAPSHOT_SIZE junto.)
const LEGACY_ALLOWLIST = new Set([
]);

// Deve ser igual a LEGACY_ALLOWLIST.size. Com o valor defasado (84 contra 77) sobravam 7 vagas
// para adicionar edges novas à allowlist sem o gate reclamar. Ao migrar uma edge para o logger,
// remova-a da allowlist E diminua este número.
const SNAPSHOT_SIZE = 0;

function listEdgeFunctions() {
  return readdirSync(FN_ROOT)
    .filter((name) => !name.startsWith("_"))
    .filter((name) => {
      const p = join(FN_ROOT, name);
      try { return statSync(p).isDirectory() && existsSync(join(p, "index.ts")); } catch { return false; }
    });
}

function indexHasLogger(name) {
  const candidates = ["index.ts", "index.tsx"];
  for (const f of candidates) {
    const p = join(FN_ROOT, name, f);
    if (!existsSync(p)) continue;
    const src = readFileSync(p, "utf8");
    return hasStructuredLogging(src);
  }
  return false;
}

function main() {
  const fns = listEdgeFunctions();
  const violations = [];
  const inactive = fns.filter(name => isReviewedInactiveEndpoint(name, readFileSync(join(FN_ROOT, name, "index.ts"), "utf8")));
  const instrumented = fns.filter(indexHasLogger);
  const legacy = fns.filter(name => !inactive.includes(name) && !instrumented.includes(name) && LEGACY_ALLOWLIST.has(name));
  const orphanAllowlist = [];

  // 1) novas edges precisam usar o logger
  for (const name of fns) {
    if (LEGACY_ALLOWLIST.has(name) || inactive.includes(name)) continue;
    if (!indexHasLogger(name)) {
      violations.push(name);
    }
  }

  // 2) entradas obsoletas na allowlist (edge removida)
  for (const name of LEGACY_ALLOWLIST) {
    if (!fns.includes(name)) orphanAllowlist.push(name);
  }

  // 3) snapshot growth detection
  const sizeDelta = LEGACY_ALLOWLIST.size - SNAPSHOT_SIZE;

  let exit = 0;
  if (violations.length) {
    console.error("\n❌ Edge functions sem logger estruturado SSOT:");
    for (const v of violations) console.error(`   • ${v}`);
    console.error(
      "\n   → Use createStructuredLogger ou withStructuredLogging de '../_shared/structured-logger.ts'",
    );
    console.error("   → Veja docs/OBSERVABILITY.md §2 para o padrão.\n");
    exit = 1;
  }
  if (orphanAllowlist.length) {
    console.error("\n⚠️  Allowlist contém edges inexistentes (limpe o snapshot):");
    for (const o of orphanAllowlist) console.error(`   • ${o}`);
    exit = 1;
  }
  if (sizeDelta < 0) {
    console.error(
      `\n❌ Allowlist encolheu (${SNAPSHOT_SIZE} → ${LEGACY_ALLOWLIST.size}). ` +
        "Atualize SNAPSHOT_SIZE para o novo tamanho, senão sobram vagas para novas exceções.",
    );
    exit = 1;
  }
  if (sizeDelta > 0) {
    console.error(
      `\n❌ Allowlist cresceu (${SNAPSHOT_SIZE} → ${LEGACY_ALLOWLIST.size}). ` +
        "Não adicione novas edges à allowlist; use o logger SSOT.",
    );
    exit = 1;
  }
  if (exit === 0) {
    console.log(
      `✅ Edge structured-logging gate OK — ${fns.length} edges (${legacy.length} legadas, ` +
        `${instrumented.length} instrumentadas, ${inactive.length} inerte).`,
    );
  }
  process.exit(exit);
}

main();
