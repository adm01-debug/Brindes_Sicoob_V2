// Função invocada pelo produto e fora da allowlist de publicação é correção que
// nunca chega ao ar.
//
// `deploy-sicoob-functions.yml` publica SOMENTE o que está em
// `requiredFunctions` (scripts/ci/verify-supabase-functions-published.mjs). Uma
// função que o front ou o E2E invoca e que não está nessa lista continua
// rodando em produção a versão antiga para sempre: o merge entra no repositório
// e o endpoint no ar não muda. Isso já aconteceu de verdade — a correção de
// injeção de prompt da PR #580 cobriu 16 edges de IA e só 6 tinham caminho de
// publicação.
//
// Medido em 02/12/2026: 110 pastas de função, 53 invocadas pelo produto, 32 na
// allowlist, 35 invocadas e fora dela.
//
// Este script é catraca, não relatório: a dívida medida vive em
// `.edge-allowlist-baseline.json` e o que reprova é dívida NOVA — uma função
// que passe a ser invocada sem entrar na allowlist. Fechar a dívida existente é
// mudança de perímetro de produção (publica endpoint que hoje não é publicado),
// então entra em lote, com o dono, não de uma vez por script.
//
// Uso:
//   node scripts/ci/check-edge-allowlist-coverage.mjs            # falha em dívida nova
//   node scripts/ci/check-edge-allowlist-coverage.mjs --listar   # imprime o furo atual
//   node scripts/ci/check-edge-allowlist-coverage.mjs --atualizar # regrava o baseline

import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const CAMINHO_BASELINE = '.edge-allowlist-baseline.json';
const EXTENSOES = ['.ts', '.tsx', '.js', '.jsx'];

/** Nomes de pasta em `supabase/functions/`, fora as compartilhadas (`_shared`). */
export function listarFuncoes(raiz = RAIZ) {
  const base = join(raiz, 'supabase/functions');
  return readdirSync(base, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith('_'))
    .map((e) => e.name)
    .sort();
}

function lerArquivos(dir, acc) {
  for (const entrada of readdirSync(dir, { withFileTypes: true })) {
    const caminho = join(dir, entrada.name);
    if (entrada.isDirectory()) {
      lerArquivos(caminho, acc);
    } else if (EXTENSOES.some((ext) => entrada.name.endsWith(ext))) {
      acc.push(readFileSync(caminho, 'utf8'));
    }
  }
  return acc;
}

/**
 * Só conta INVOCAÇÃO, nunca menção. Casar o nome solto infla a conta: o nome
 * aparece em comentário, em tipo e em string de telemetria. Os três padrões
 * abaixo são as formas reais de chamar uma edge neste repositório.
 */
export function detectarInvocadas(funcoes, textoDasOrigens) {
  return funcoes.filter((fn) => {
    const e = fn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const padrao = new RegExp(
      `invoke\\(\\s*['"\`]${e}['"\`]` +
        `|invokeEdge\\(\\s*['"\`]${e}['"\`]` +
        // `getSupabaseFunctionUrl('nome')` monta a URL por helper, entao nao
        // casa com nenhum dos outros tres padroes. Dez funcoes de `src/` sao
        // chamadas so por aqui — `ai-recommendations` entre elas, que sem esta
        // linha era classificada como "so do E2E, nao publicar" enquanto
        // `src/hooks/useAIRecommendations.ts:108` a chama em producao.
        `|getSupabaseFunctionUrl\\(\\s*['"\`]${e}['"\`]` +
        `|functions/v1/${e}(?:['"\`/?]|$)`,
      'm',
    );
    return padrao.test(textoDasOrigens);
  });
}

function textoDaOrigem(origem, raiz = RAIZ) {
  const dir = join(raiz, origem);
  try {
    if (!statSync(dir).isDirectory()) return '';
  } catch {
    // Origem ausente numa árvore parcial não é erro deste contrato.
    return '';
  }
  return lerArquivos(dir, []).join('\n');
}

/**
 * O furo: invocada pelo PRODUTO e fora da allowlist de publicação.
 *
 * `src/` e `e2e/` não valem o mesmo. Função que só o E2E chama é auxiliar de
 * QA (`e2e-cleanup`) e publicar em produção seria o erro oposto — por isso ela
 * sai do furo e entra em `apenasE2E`, para ficar visível sem virar cobrança.
 *
 * Limite conhecido do detector: ele casa só nome literal. Invocação por
 * variável (`invoke(nomeDaFuncao)`) passa batido, então `furo` é piso, não
 * teto.
 */
export async function medirFuro(raiz = RAIZ) {
  const { requiredFunctions } = await import(
    join(raiz, 'scripts/ci/verify-supabase-functions-published.mjs')
  );
  const allowlist = new Set(requiredFunctions);
  const funcoes = listarFuncoes(raiz);
  const noFront = new Set(detectarInvocadas(funcoes, textoDaOrigem('src', raiz)));
  const noE2E = new Set(detectarInvocadas(funcoes, textoDaOrigem('e2e', raiz)));

  const foraDaAllowlist = funcoes.filter((fn) => !allowlist.has(fn));
  return {
    totalDeFuncoes: funcoes.length,
    naAllowlist: allowlist.size,
    invocadas: new Set([...noFront, ...noE2E]).size,
    furo: foraDaAllowlist.filter((fn) => noFront.has(fn)).sort(),
    apenasE2E: foraDaAllowlist.filter((fn) => noE2E.has(fn) && !noFront.has(fn)).sort(),
  };
}

export function lerBaseline(raiz = RAIZ) {
  try {
    const dados = JSON.parse(readFileSync(join(raiz, CAMINHO_BASELINE), 'utf8'));
    return Array.isArray(dados.semCaminhoDePublicacao) ? dados.semCaminhoDePublicacao : [];
  } catch {
    return null;
  }
}

/**
 * Compara o furo medido com o conhecido. Só dívida NOVA reprova; dívida que
 * saiu do furo é reportada para o baseline ser apertado, nunca afrouxado em
 * silêncio.
 */
export function comparar(furo, baseline) {
  if (baseline === null) {
    return { novas: furo, resolvidas: [], problema: `${CAMINHO_BASELINE} ausente ou ilegível` };
  }
  const conhecidas = new Set(baseline);
  const atuais = new Set(furo);
  return {
    novas: furo.filter((fn) => !conhecidas.has(fn)),
    resolvidas: baseline.filter((fn) => !atuais.has(fn)),
    problema: null,
  };
}

async function principal() {
  const medida = await medirFuro();
  const listar = process.argv.includes('--listar');
  const atualizar = process.argv.includes('--atualizar');

  const resumo =
    `${medida.totalDeFuncoes} funções no repositório, ` +
    `${medida.invocadas} invocadas pelo produto, ` +
    `${medida.naAllowlist} publicáveis, ` +
    `${medida.furo.length} invocadas pelo front sem caminho de publicação` +
    (medida.apenasE2E.length > 0
      ? ` (+${medida.apenasE2E.length} só do E2E, que não devem ser publicadas: ${medida.apenasE2E.join(', ')})`
      : '');

  if (atualizar) {
    writeFileSync(
      join(RAIZ, CAMINHO_BASELINE),
      `${JSON.stringify(
        {
          medidoEm: new Date().toISOString(),
          comoRegerar: 'node scripts/ci/check-edge-allowlist-coverage.mjs --atualizar',
          porQue:
            'deploy-sicoob-functions.yml publica somente requiredFunctions; função fora dela nunca recebe correção em produção.',
          semCaminhoDePublicacao: medida.furo,
          apenasE2ENaoPublicar: medida.apenasE2E,
        },
        null,
        2,
      )}\n`,
      'utf8',
    );
    console.log(`${CAMINHO_BASELINE} regravado: ${resumo}`);
    return;
  }

  if (listar) {
    console.log(resumo);
    for (const fn of medida.furo) console.log(`  ${fn}`);
    return;
  }

  const { novas, resolvidas, problema } = comparar(medida.furo, lerBaseline());
  if (problema) {
    console.error(`ERRO: ${problema}`);
    process.exit(1);
  }

  console.log(resumo);
  if (resolvidas.length > 0) {
    console.log(
      `Saíram do furo (aperte o baseline com --atualizar): ${resolvidas.join(', ')}`,
    );
  }
  if (novas.length > 0) {
    console.error(
      '::error::Função invocada pelo produto e fora da allowlist de publicação: ' +
        `${novas.join(', ')}. Correção nela nunca chega ao ar. ` +
        'Acrescente em requiredFunctions (scripts/ci/verify-supabase-functions-published.mjs) ' +
        'e no laço do deploy-sicoob-functions.yml, ou justifique no baseline.',
    );
    process.exit(1);
  }
  console.log('Nenhuma dívida nova de cobertura de publicação.');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  principal().catch((erro) => {
    console.error(erro instanceof Error ? erro.message : erro);
    process.exit(1);
  });
}
