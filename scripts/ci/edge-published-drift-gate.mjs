#!/usr/bin/env node
/**
 * Catraca sobre o relatório de `scripts/check-edge-published-source.mjs`.
 *
 * Por que existe: aquele script é diagnóstico e sai 0 sempre, porque
 * `ausente-no-repo` e `a-classificar` pediam decisão humana. Sem uma catraca,
 * ninguém é avisado quando alguém altera uma função direto no painel do Supabase.
 *
 * O gate traduz cada estado em severidade e falha só no que é inequívoco:
 *   bloqueio  ausente-no-repo        módulo publicado sem arquivo no repo; publicar apagaria trabalho vivo
 *   bloqueio  nao-colhida            a função não foi lida; nada se conclui sobre ela
 *   alerta    simbolo-so-em-producao produção tem símbolo que o repo não tem = edição fora do fluxo versionado
 *   aviso     a-classificar          valor vivo que o repo não tem na mesma forma; o auditor já registra que é benigno
 *
 * `repo-a-frente` e `equivalente` são esperados: o repo pode conter código ainda
 * não publicado, e o corpo publicado é transpilado.
 *
 * Uso:
 *   node scripts/ci/edge-published-drift-gate.mjs --json relatorio.json [--resumo]
 *     --resumo  também anexa o resumo em $GITHUB_STEP_SUMMARY quando existir
 */
import { appendFileSync, existsSync, readFileSync } from 'node:fs';

export const SEVERIDADE = {
  equivalente: 'ok',
  'repo-a-frente': 'ok',
  'a-classificar': 'aviso',
  'simbolo-so-em-producao': 'alerta',
  'ausente-no-repo': 'bloqueio',
  'nao-colhida': 'bloqueio',
};

/** Estado desconhecido é tratado como bloqueio: um relatório que mudou de formato não pode passar calado. */
export function severidadeDe(estado) {
  return SEVERIDADE[estado] ?? 'bloqueio';
}

export function classificar(relatorio) {
  const grupos = { bloqueio: [], alerta: [], aviso: [], ok: [] };
  for (const item of relatorio) {
    const sev = severidadeDe(item.estado);
    grupos[sev].push(`${item.slug} (${item.estado})`);
  }
  const bloqueios = grupos.bloqueio;
  const alertas = grupos.alerta;
  return {
    grupos,
    bloqueios,
    alertas,
    avisos: grupos.aviso,
    falha: bloqueios.length > 0 || alertas.length > 0,
  };
}

export function montarResumo(resultado, total) {
  const linhas = [
    '## Deriva entre o fonte publicado e o repositório (Edge Functions)',
    '',
    `Módulos comparados: **${total}**`,
    '',
    `| Severidade | Quantidade |`,
    `| --- | --- |`,
    `| Bloqueio | ${resultado.bloqueios.length} |`,
    `| Alerta | ${resultado.alertas.length} |`,
    `| Aviso | ${resultado.avisos.length} |`,
    `| Ok | ${resultado.grupos.ok.length} |`,
  ];
  const listar = (titulo, itens) => {
    if (itens.length === 0) return;
    linhas.push('', `### ${titulo}`, '');
    for (const i of itens) linhas.push(`- ${i}`);
  };
  listar('Bloqueios — leia antes de publicar qualquer função', resultado.bloqueios);
  listar('Alertas — indício de edição direto no painel do Supabase', resultado.alertas);
  listar('Avisos — valor vivo que o repo não tem na mesma forma', resultado.avisos);
  linhas.push('', resultado.falha
    ? 'Resultado: **há divergência que exige decisão antes de publicar.**'
    : 'Resultado: **nenhuma alteração feita fora do fluxo versionado.**');
  return `${linhas.join('\n')}\n`;
}

function principal() {
  const args = process.argv.slice(2);
  const iJson = args.indexOf('--json');
  if (iJson < 0 || !args[iJson + 1]) {
    console.error('::error title=Gate de deriva sem relatório::use --json <arquivo> com a saída de check-edge-published-source.mjs');
    process.exitCode = 2;
    return;
  }
  const arquivo = args[iJson + 1];
  if (!existsSync(arquivo)) {
    console.error(`::error title=Gate de deriva sem relatório::não encontrei ${arquivo}`);
    process.exitCode = 2;
    return;
  }
  const relatorio = JSON.parse(readFileSync(arquivo, 'utf8'));
  if (!Array.isArray(relatorio) || relatorio.length === 0) {
    console.error('::error title=Gate de deriva sem dados::o relatório está vazio ou não é uma lista');
    process.exitCode = 2;
    return;
  }
  const resultado = classificar(relatorio);
  const resumo = montarResumo(resultado, relatorio.length);
  console.log(resumo);

  if (args.includes('--resumo') && process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, resumo);
  }
  for (const b of resultado.bloqueios) console.error(`::error title=Deriva bloqueante::${b}`);
  for (const a of resultado.alertas) console.error(`::warning title=Edicao fora do fluxo::${a}`);
  process.exitCode = resultado.falha ? 1 : 0;
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop())) {
  principal();
}
