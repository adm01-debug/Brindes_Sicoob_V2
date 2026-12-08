#!/usr/bin/env node
/**
 * PLC-34: prova que a CSP de `vercel.json` chegou a producao publicada.
 *
 * Por que existe separado de `tests/scenarios/producao-publicada.mjs`: aquele
 * roda no CI do *pull request*, antes de o Vercel publicar. Comparar os
 * cabecalhos ali reprova justamente a PR que corrige a CSP, porque producao
 * ainda serve a versao anterior ao merge. Este script roda *depois* do deploy,
 * quando a igualdade e a pergunta certa.
 *
 * Saida: exit 0 se producao entrega exatamente a CSP do vercel.json;
 *        exit 1 se divergir; exit 2 se nao foi possivel alcancar producao.
 *
 * Uso: node scripts/verify-csp-producao.mjs [--url https://origem]
 */
import { readFileSync } from 'node:fs';

const argUrl = process.argv.indexOf('--url');
const origem = (argUrl > -1 ? process.argv[argUrl + 1] : 'https://brindes-sicoob-v2.vercel.app')
  .replace(/\/$/, '');

const config = JSON.parse(readFileSync('vercel.json', 'utf8'));
const esperada = config.headers
  .flatMap((rule) => rule.headers)
  .find((header) => header.key.toLowerCase() === 'content-security-policy')?.value;

if (!esperada) {
  console.error('vercel.json nao declara Content-Security-Policy; nada a verificar');
  process.exit(1);
}

let resposta;
try {
  resposta = await fetch(`${origem}/`, {
    method: 'GET',
    redirect: 'follow',
    signal: AbortSignal.timeout(20_000),
  });
} catch (erro) {
  console.error(`nao foi possivel alcancar ${origem}: ${erro.message}`);
  process.exit(2);
}

if (resposta.status !== 200) {
  console.error(`${origem}/ respondeu ${resposta.status}; esperado 200`);
  process.exit(1);
}

const obtida = resposta.headers.get('content-security-policy');
if (!obtida) {
  console.error(`${origem}/ nao entregou Content-Security-Policy`);
  process.exit(1);
}

if (obtida.trim() !== esperada.trim()) {
  console.error('CSP de producao divergente do vercel.json');
  console.error(`  producao    : ${obtida.trim()}`);
  console.error(`  vercel.json : ${esperada.trim()}`);
  process.exit(1);
}

console.log(`CSP de ${origem}/ identica a do vercel.json`);
