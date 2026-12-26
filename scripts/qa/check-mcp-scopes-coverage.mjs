#!/usr/bin/env node
/**
 * EDG-50: a tela de emissão de chave MCP anuncia, por escopo, quais
 * ferramentas aquele escopo libera. Se a lista cita uma ferramenta que o
 * `mcp-server` não registra, o admin concede um escopo prometendo algo que
 * não existe; se uma ferramenta registrada não aparece em nenhum escopo, ela
 * só funciona para chave FULL — que é justamente o que se quer evitar.
 *
 * Lê os dois lados do código (sem importar nada) e cruza.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const scopesSrc = readFileSync(resolve(raiz, 'src/lib/mcp/scopes.ts'), 'utf8');
const serverSrc = readFileSync(resolve(raiz, 'supabase/functions/mcp-server/index.ts'), 'utf8');

/** Ferramentas registradas: nome literal como primeiro argumento de defineTool. */
const registradas = new Set(
  [...serverSrc.matchAll(/defineTool<[^>]*>\(\s*\n\s*"([a-z_]+)"/g)].map((m) => m[1]),
);
// `ping` é registrada por mcpServer.tool direto, sem escopo.
if (/\bmcpServer\.tool\("ping"/.test(serverSrc)) registradas.add('ping');

/** Ferramentas prometidas por escopo na UI. */
const prometidas = new Map();
const blocoScopes = scopesSrc.slice(scopesSrc.indexOf('SCOPE_DESCRIPTIONS'));
for (const m of blocoScopes.matchAll(/"([a-z]+:read|[a-z]+:write|\*)":\s*\{[\s\S]*?tools:\s*\[([^\]]*)\]/g)) {
  const tools = [...m[2].matchAll(/"([a-z_]+)"/g)].map((t) => t[1]);
  prometidas.set(m[1], tools);
}

const erros = [];
for (const [escopo, tools] of prometidas) {
  for (const tool of tools) {
    if (!registradas.has(tool)) erros.push(`escopo ${escopo} anuncia "${tool}", que o mcp-server nao registra`);
  }
}
const cobertas = new Set([...prometidas.values()].flat());
for (const tool of registradas) {
  if (tool === 'ping') continue;
  if (!cobertas.has(tool)) erros.push(`ferramenta "${tool}" nao aparece em nenhum escopo (so roda com chave FULL)`);
}

if (erros.length > 0) {
  console.error('Escopos MCP x ferramentas registradas:');
  for (const e of erros) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`ok: ${registradas.size} ferramentas registradas, ${prometidas.size} escopos conferidos`);
