#!/usr/bin/env node
/**
 * PLC-16: vigia do diretorio unico de teste.
 *
 * Durante muito tempo o repo teve tres diretorios de teste em paralelo:
 * `tests/` (a suite principal), `src/tests/` e `src/**\/__tests__/`. O Vitest
 * coleta todos eles, entao nada quebrava - e exatamente por isso o terceiro
 * diretorio nunca saia: teste novo entrava em qualquer lugar, e suite
 * esquecida em `src/` nao aparecia em lugar nenhum.
 *
 * A convencao e uma so: `e2e/` (Playwright), `supabase/functions/**\/*.test.ts`
 * (Deno) e todo o resto em `tests/`. Qualquer `*.test.*` ou `*.spec.*` fora
 * desses dois caminhos reprova o build.
 *
 * Uso: node scripts/check-test-layout.mjs [--json]
 */
import { readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const RAIZ = process.cwd();
const SAIDA_JSON = process.argv.includes('--json');
const IGNORAR = new Set(['node_modules', '.git', 'dist', 'build', 'coverage', '.vite', 'playwright-report', 'test-results']);
const RE_TESTE = /\.(test|spec)\.[cm]?[jt]sx?$/;

/** Diretorios permitidos para teste, relativos a raiz. */
const PERMITIDOS = [
  (rel) => rel.startsWith('tests' + sep),
  (rel) => rel.startsWith('e2e' + sep),
  (rel) => rel.startsWith('supabase' + sep + 'functions' + sep),
];

function permitido(rel) {
  return PERMITIDOS.some((fn) => fn(rel));
}

function varrer(dir, achados) {
  for (const entrada of readdirSync(dir)) {
    if (IGNORAR.has(entrada)) continue;
    const completo = join(dir, entrada);
    const st = statSync(completo);
    if (st.isDirectory()) {
      varrer(completo, achados);
    } else if (RE_TESTE.test(entrada)) {
      const rel = relative(RAIZ, completo);
      if (!permitido(rel)) achados.push(rel.split(sep).join('/'));
    }
  }
}

const foraDoLugar = [];
varrer(RAIZ, foraDoLugar);

if (SAIDA_JSON) {
  console.log(JSON.stringify({ foraDoLugar }, null, 2));
} else if (foraDoLugar.length === 0) {
  console.log('PLC-16: nenhum teste fora de tests/, e2e/ ou supabase/functions/.');
} else {
  console.error(`PLC-16: ${foraDoLugar.length} teste(s) fora do diretorio unico:`);
  for (const arq of foraDoLugar) console.error(`  ${arq}  -> mova para tests/`);
  console.error('\nConvencao: frontend e lib em `tests/`, ponta a ponta em `e2e/`, deno junto da funcao.');
}
process.exit(foraDoLugar.length > 0 ? 1 : 0);