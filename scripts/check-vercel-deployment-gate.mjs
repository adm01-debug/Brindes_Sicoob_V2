#!/usr/bin/env node
// QA-40 — gate do Vercel: nenhuma branch de agente pode gerar deploy.
//
// `vercel.json` → `git.deploymentEnabled` é a única alavanca versionada que
// impede a Vercel de construir uma branch. Sem ela, cada push de agente abre
// uma prévia e consome cota de build — e, pior, uma prévia pode ser promovida
// achando que é o artefato revisado.
//
// O arquivo já listava os prefixos de agente; o que faltava era alguém conferir
// que a lista continuasse lá. Remover uma linha dela não quebra build nenhum,
// então nenhum teste existente reclamava.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Prefixos de branch de agente. Um agente novo entra aqui no mesmo PR que o
// apresenta; o padrão é `<nome>/**`, e `claude*/**` cobre as variações antigas
// (`claude-fix-x`, `claude/fix-x`).
export const PREFIXOS_OBRIGATORIOS = [
  'claude*/**',
  'copilot/**',
  'codex/**',
  'devin/**',
  'dependabot/**',
];

export function auditarVercel(texto) {
  const achados = [];

  let cfg;
  try {
    cfg = JSON.parse(texto);
  } catch (err) {
    return [{ regra: 'json-invalido', detalhe: `vercel.json não é JSON válido: ${err.message}` }];
  }

  const gates = cfg?.git?.deploymentEnabled;
  if (gates === undefined) {
    achados.push({
      regra: 'gate-ausente',
      detalhe:
        'vercel.json sem git.deploymentEnabled: toda branch de agente gera prévia e consome cota de build',
    });
    return achados;
  }

  if (typeof gates !== 'object' || gates === null || Array.isArray(gates)) {
    achados.push({
      regra: 'gate-formato',
      detalhe: 'git.deploymentEnabled precisa ser um objeto { "<branch>": false }',
    });
    return achados;
  }

  for (const prefixo of PREFIXOS_OBRIGATORIOS) {
    if (!(prefixo in gates)) {
      achados.push({
        regra: 'prefixo-ausente',
        detalhe: `git.deploymentEnabled não desliga "${prefixo}": pushes desse agente geram deploy`,
      });
      continue;
    }
    // `true` é pior que ausente: afirma intenção de publicar.
    if (gates[prefixo] !== false) {
      achados.push({
        regra: 'prefixo-ativo',
        detalhe: `git.deploymentEnabled["${prefixo}"] é ${JSON.stringify(gates[prefixo])}, deveria ser false`,
      });
    }
  }

  return achados;
}

function main() {
  const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const arquivo = path.join(raiz, 'vercel.json');

  if (!fs.existsSync(arquivo)) {
    // Projeto que não usa Vercel: nada a proteger, e falhar aqui seria ruído.
    console.log('vercel.json ausente; gate do Vercel não se aplica.');
    return;
  }

  const achados = auditarVercel(fs.readFileSync(arquivo, 'utf8'));
  if (achados.length === 0) {
    console.log(`✅ ${PREFIXOS_OBRIGATORIOS.length} prefixo(s) de agente desligados no Vercel.`);
    return;
  }

  for (const a of achados) console.error(`❌ [${a.regra}] ${a.detalhe}`);
  console.error(`\n${achados.length} achado(s) em vercel.json. Ver docs/RUNBOOKS/ENTREGA.md.`);
  process.exitCode = 1;
}

if (import.meta.url === `file://${process.argv[1]}`) main();
