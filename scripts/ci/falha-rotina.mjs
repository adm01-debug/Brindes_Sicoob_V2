#!/usr/bin/env node
/**
 * QA-43 — transforma falha de CI/rotina agendada em issue rastreavel.
 *
 * Antes: workflow vermelho ficava so no painel; ninguem sabia. O cron de verba ou
 * de aprovacao podia parar por dias.
 *
 * Regras:
 *  - uma issue por (workflow, motivo), nao uma por execucao: abre se nao existir
 *    aberta com a mesma chave, senao comenta para nao virar enxurrada.
 *  - a chave fica num marcador invisivel no corpo, entao renomear o titulo nao cria
 *    issue nova.
 *  - se o token nao tiver issues:write, avisa e sai com 0: a notificacao nunca
 *    pode ser o motivo de o job parecer quebrado.
 */
import { readFileSync } from 'node:fs';

const MARCA = '<!-- falha-rotina:';

export function chaveDeFalha(workflow, motivo) {
  return `${workflow}::${motivo}`;
}

export function corpoDaIssue({ workflow, motivo, runUrl, sha, detalhe }) {
  return [
    `${MARCA}${chaveDeFalha(workflow, motivo)} -->`,
    `A rotina **${workflow}** falhou.`,
    '',
    `- Motivo: \`${motivo}\``,
    `- Execucao: ${runUrl}`,
    `- Commit: \`${sha}\``,
    '',
    detalhe ? '```\n' + detalhe.slice(0, 6000) + '\n```' : '_Sem detalhe adicional._',
    '',
    'Fechar esta issue quando a rotina voltar verde — a proxima falha reabre sozinha.',
  ].join('\n');
}

export function tituloDaIssue(workflow, motivo) {
  return `[rotina vermelha] ${workflow} — ${motivo}`;
}

async function gh(caminho, init) {
  const r = await fetch(`https://api.github.com${caminho}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${process.env.GH_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init?.headers || {}),
    },
  });
  if (!r.ok) throw new Error(`${init?.method || 'GET'} ${caminho} -> ${r.status} ${await r.text()}`);
  return r.status === 204 ? null : r.json();
}

async function principal() {
  const repo = process.env.GITHUB_REPOSITORY;
  const workflow = process.env.WORKFLOW_NAME || 'rotina';
  const motivo = process.env.MOTIVO || 'falha';
  const runUrl = process.env.RUN_URL || '';
  const sha = process.env.SHA || '';
  const titulo = tituloDaIssue(workflow, motivo);
  const chave = chaveDeFalha(workflow, motivo);

  let detalhe = '';
  if (process.env.DETALHE_ARQUIVO) {
    try { detalhe = readFileSync(process.env.DETALHE_ARQUIVO, 'utf8'); } catch { detalhe = ''; }
  }

  const abertas = await gh(`/repos/${repo}/issues?state=open&labels=rotina-vermelha&per_page=100`);
  const existente = abertas.find((i) => (i.body || '').includes(`${MARCA}${chave} -->`));

  if (existente) {
    await gh(`/repos/${repo}/issues/${existente.number}/comments`, {
      method: 'POST',
      body: JSON.stringify({ body: corpoDaIssue({ workflow, motivo, runUrl, sha, detalhe }) }),
    });
    console.log(`comentario adicionado na issue #${existente.number}`);
    return;
  }

  const nova = await gh(`/repos/${repo}/issues`, {
    method: 'POST',
    body: JSON.stringify({
      title: titulo,
      body: corpoDaIssue({ workflow, motivo, runUrl, sha, detalhe }),
      labels: ['rotina-vermelha'],
    }),
  });
  console.log(`issue #${nova.number} aberta: ${titulo}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  principal().catch((e) => {
    console.error(`QA-43: nao foi possivel notificar (${e.message})`);
    process.exit(0);
  });
}
