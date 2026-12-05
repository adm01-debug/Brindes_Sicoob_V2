#!/usr/bin/env node
/**
 * atualizar-inventario-api.mjs
 *
 * Regera `scripts/db/.inventory-cache.json` a partir do contrato vivo da Data
 * API (OpenAPI administrativo) e da listagem de Storage do projeto oficial.
 *
 * Por quê existe: `check-runtime-refs.mjs` (rodado no CI de toda PR) recusa
 * snapshot com mais de 30 dias (RUNTIME_INVENTORY_MAX_AGE_DAYS) e o cache só
 * era renovado à mão. Quando a janela vencia, **toda** PR ficava vermelha até
 * alguém lembrar de regenerar. Este script fecha esse laço.
 *
 * O conteúdo só é gravado se de fato mudou: a data de coleta e os hashes são
 * reescritos sempre, mas o arquivo só é reescrito quando o contrato (relações,
 * RPCs, buckets, hashes) difere do cache atual — assim o PR automático só
 * abre quando há mudança real.
 *
 * Uso:
 *   node scripts/db/atualizar-inventario-api.mjs           # grava se mudou
 *   node scripts/db/atualizar-inventario-api.mjs --check   # não grava; sai 1 se o cache vence
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { collectLiveInventory, PROJECT_REF } from './check-live-api-inventory.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const CACHE_PATH = join(ROOT, 'scripts', 'db', '.inventory-cache.json');
const DEFAULT_MAX_AGE_DAYS = 30;

export function idadeEmDias(capturedAt, agora = new Date()) {
  const capturado = Date.parse(capturedAt);
  if (Number.isNaN(capturado)) return Infinity;
  return (agora.getTime() - capturado) / 86_400_000;
}

/** Diferenças relevantes entre o cache em disco e o inventário vivo. */
export function mudancasRelevantes(atual, vivo) {
  const mudancas = [];
  for (const kind of ['relations', 'functions', 'buckets']) {
    const antes = new Set(atual?.[kind] ?? []);
    const depois = new Set(vivo[kind] ?? []);
    const novas = [...depois].filter((n) => !antes.has(n)).sort();
    const removidas = [...antes].filter((n) => !depois.has(n)).sort();
    if (novas.length || removidas.length) mudancas.push({ kind, novas, removidas });
  }
  for (const kind of ['relations', 'functions', 'buckets']) {
    const antes = atual?.contract_sha256?.[kind] ?? {};
    const depois = vivo.contract_sha256?.[kind] ?? {};
    const alteradas = [...new Set([...Object.keys(antes), ...Object.keys(depois)])]
      .filter((n) => antes[n] !== undefined && depois[n] !== undefined && antes[n] !== depois[n])
      .sort();
    if (alteradas.length) mudancas.push({ kind: `contract_sha256:${kind}`, alteradas });
  }
  return mudancas;
}

async function main() {
  const check = process.argv.includes('--check');
  const maxAge = Number(process.env.RUNTIME_INVENTORY_MAX_AGE_DAYS ?? DEFAULT_MAX_AGE_DAYS);
  const atual = existsSync(CACHE_PATH) ? JSON.parse(readFileSync(CACHE_PATH, 'utf8')) : null;

  if (check) {
    const idade = atual ? idadeEmDias(atual.generated_at) : Infinity;
    if (idade > maxAge) {
      console.error(
        `[atualizar-inventario] cache venceu: ${atual?.generated_at ?? 'ausente'}, ${Math.floor(idade)} dias (limite ${maxAge}).`,
      );
      process.exitCode = 1;
      return;
    }
    console.log(`[atualizar-inventario] cache em dia: ${Math.floor(idade)} dias de ${maxAge}.`);
    return;
  }

  const vivo = await collectLiveInventory();
  if (vivo.project_ref !== PROJECT_REF) {
    throw new Error(`Projeto inesperado no snapshot: ${vivo.project_ref}.`);
  }
  const mudancas = mudancasRelevantes(atual, vivo);
  writeFileSync(CACHE_PATH, JSON.stringify(vivo, null, 2) + '\n');

  if (mudancas.length === 0) {
    console.log('[atualizar-inventario] sem mudança de contrato; data de coleta renovada.');
    return;
  }
  console.log(`[atualizar-inventario] ${mudancas.length} mudança(s) de contrato:`);
  for (const m of mudancas) console.log(`- ${m.kind}: ${JSON.stringify(m)}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(`[atualizar-inventario] ${error.message}`);
    process.exitCode = 2;
  });
}