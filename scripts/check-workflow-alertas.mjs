#!/usr/bin/env node
/**
 * PLC-10: toda rotina agendada precisa avisar quando quebra.
 *
 * Existe um job reutilizavel (`notificar-falha.yml`, QA-43) que abre ou comenta uma
 * issue quando o workflow falha. Ele so ajuda quem o chama — e quase ninguem chamava:
 * de 25 workflows, 5 rodam por `schedule` e nenhum deles notificava. Rotina semanal
 * que quebra em silencio e rotina que nao existe.
 *
 * Regra: workflow com `schedule:` no gatilho tem de ter um job que use
 * `./.github/workflows/notificar-falha.yml`. Os unicos dispensados sao este proprio
 * arquivo e os que rodam SO por gatilho de PR (nao ha rotina para vigiar).
 *
 * Uso: node scripts/check-workflow-alertas.mjs [--json]
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const RAIZ = process.cwd();
const DIR = join(RAIZ, '.github', 'workflows');
const SAIDA_JSON = process.argv.includes('--json');
const DISPENSADOS = new Set(['notificar-falha.yml']);

/** YAML de workflow nao tem parser aqui de proposito: as chaves de topo sao planas. */
function blocoDeTriggers(texto) {
  const linhas = texto.split('\n');
  const inicio = linhas.findIndex((l) => /^on:\s*$/.test(l) || /^on:\s*\[/.test(l));
  if (inicio === -1) return '';
  const corpo = [];
  for (let i = inicio + 1; i < linhas.length; i += 1) {
    const l = linhas[i];
    if (/^[A-Za-z_]/.test(l)) break;
    corpo.push(l);
  }
  return [linhas[inicio], ...corpo].join('\n');
}

export function auditar(arquivos) {
  const achados = [];
  for (const { nome, texto } of arquivos) {
    if (DISPENSADOS.has(nome)) continue;
    const triggers = blocoDeTriggers(texto);
    if (!/^\s*schedule:/m.test(triggers)) continue;
    if (texto.includes('notificar-falha.yml')) continue;
    achados.push({
      workflow: nome,
      motivo: 'roda por schedule e nao chama notificar-falha.yml',
    });
  }
  return achados;
}

const arquivos = readdirSync(DIR)
  .filter((n) => n.endsWith('.yml') || n.endsWith('.yaml'))
  .map((nome) => ({ nome, texto: readFileSync(join(DIR, nome), 'utf8') }));

const achados = auditar(arquivos);

if (SAIDA_JSON) {
  console.log(JSON.stringify({ achados, total: arquivos.length }, null, 2));
} else if (achados.length === 0) {
  const agendados = arquivos.filter(
    (a) => !DISPENSADOS.has(a.nome) && /^\s*schedule:/m.test(blocoDeTriggers(a.texto)),
  ).length;
  console.log(`PLC-10: ${agendados} rotina(s) agendada(s), todas notificam falha.`);
} else {
  console.error(`PLC-10: ${achados.length} rotina(s) agendada(s) falham em silencio:`);
  for (const a of achados) console.error(`  ${a.workflow}  -> ${a.motivo}`);
  console.error('\nAdicione ao final do workflow:');
  console.error('  notificar-falha:');
  console.error('    needs: [<jobs>]');
  console.error('    if: failure() || cancelled()');
  console.error('    permissions: { contents: read, issues: write }');
  console.error('    uses: ./.github/workflows/notificar-falha.yml');
  console.error('    with: { motivo: <slug> }');
}
process.exit(achados.length > 0 ? 1 : 0);