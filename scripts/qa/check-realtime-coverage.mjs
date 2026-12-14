#!/usr/bin/env node
/**
 * DB-25 — guarda de cobertura do Realtime.
 *
 * O canal `postgres_changes` só entrega o que está na publicação seletiva
 * `supabase_realtime` (puballtables=false). Uma assinatura em tabela não
 * publicada não dá erro: o hook fica mudo e a tela envelhece sem avisar. Foi
 * exatamente o caso de `quote_items` em GestorOrcamentos.tsx:49.
 *
 * Este script cruza o que o código assina com a lista real da publicação
 * (scripts/qa/realtime-publication.json) e falha quando:
 *   - o código assina tabela que não está publicada;
 *   - uma tabela proibida (guarda segredo) aparece publicada.
 *
 * Sai 0 quando alinhado. `--listar` imprime as assinaturas encontradas.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const RAIZ = resolve(process.cwd());
const MANIFESTO = resolve(RAIZ, 'scripts/qa/realtime-publication.json');
const SRC = resolve(RAIZ, 'src');
const EXTENSOES = new Set(['.ts', '.tsx']);
const JANELA = 400;

const RE_TABELA_OBJETO = /table:\s*['"]([A-Za-z0-9_]+)['"]/g;
const RE_CALL_SITE = /useRealtimeSync\(\s*['"]([A-Za-z0-9_]+)['"]/g;

function linhaDe(texto, indice) {
  let linha = 1;
  for (let i = 0; i < indice; i += 1) if (texto[i] === '\n') linha += 1;
  return linha;
}

function ehComentario(texto, indice) {
  const inicio = texto.lastIndexOf('\n', indice) + 1;
  const trecho = texto.slice(inicio, indice + 1).trimStart();
  return trecho.startsWith('*') || trecho.startsWith('//') || trecho.startsWith('/*');
}

export function extrairAssinaturas(texto, arquivo = '<memoria>') {
  const achados = [];
  const vistos = new Set();
  const registrar = (tabela, indice) => {
    const chave = `${arquivo}:${tabela}`;
    if (vistos.has(chave)) return;
    vistos.add(chave);
    achados.push({ tabela, arquivo, linha: linhaDe(texto, indice) });
  };

  let posicao = texto.indexOf('postgres_changes');
  while (posicao !== -1) {
    if (!ehComentario(texto, posicao)) {
      const janela = texto.slice(posicao, posicao + JANELA);
      for (const match of janela.matchAll(RE_TABELA_OBJETO)) {
        registrar(match[1], posicao + match.index);
      }
    }
    posicao = texto.indexOf('postgres_changes', posicao + 1);
  }

  for (const match of texto.matchAll(RE_CALL_SITE)) registrar(match[1], match.index);

  return achados;
}

export function listarArquivos(diretorio) {
  const arquivos = [];
  for (const entrada of readdirSync(diretorio)) {
    const caminho = join(diretorio, entrada);
    if (statSync(caminho).isDirectory()) {
      arquivos.push(...listarArquivos(caminho));
    } else if (EXTENSOES.has(caminho.slice(caminho.lastIndexOf('.')))) {
      arquivos.push(caminho);
    }
  }
  return arquivos;
}

export function avaliar(assinaturas, manifesto) {
  const publicadas = new Set(manifesto.tabelas);
  const proibidas = new Set(manifesto.proibidas ?? []);
  const assinadas = new Set(assinaturas.map((a) => a.tabela));

  const faltando = [...assinadas].filter((t) => !publicadas.has(t)).sort();
  const proibidasPublicadas = [...proibidas].filter((t) => publicadas.has(t)).sort();
  const semConsumidor = [...publicadas].filter((t) => !assinadas.has(t)).sort();

  return {
    ok: faltando.length === 0 && proibidasPublicadas.length === 0,
    publicadas: [...publicadas].sort(),
    assinadas: [...assinadas].sort(),
    faltando,
    proibidasPublicadas,
    semConsumidor,
  };
}

export function coletarAssinaturas(diretorioSrc = SRC, raiz = RAIZ) {
  return listarArquivos(diretorioSrc).flatMap((caminho) =>
    extrairAssinaturas(readFileSync(caminho, 'utf8'), relative(raiz, caminho).replaceAll('\\', '/')),
  );
}

function main() {
  const manifesto = JSON.parse(readFileSync(MANIFESTO, 'utf8'));
  const assinaturas = coletarAssinaturas();
  const resultado = avaliar(assinaturas, manifesto);

  if (process.argv.includes('--listar')) {
    for (const a of assinaturas) console.log(`${a.tabela.padEnd(32)} ${a.arquivo}:${a.linha}`);
  }

  if (resultado.semConsumidor.length > 0) {
    console.warn(
      `[realtime] publicada sem assinatura no código: ${resultado.semConsumidor.join(', ')} ` +
        '(custo de WAL sem consumidor — conferir antes de remover)',
    );
  }

  if (resultado.faltando.length > 0) {
    console.error(
      `[realtime] assinada mas fora da publicação seletiva: ${resultado.faltando.join(', ')}. ` +
        'Publique na migration ou remova a assinatura — hoje o hook fica mudo.',
    );
  }

  if (resultado.proibidasPublicadas.length > 0) {
    console.error(
      `[realtime] tabela com segredo publicada: ${resultado.proibidasPublicadas.join(', ')}. ` +
        'postgres_changes entrega a linha completa ao navegador.',
    );
  }

  console.log(
    `[realtime] ${resultado.assinadas.length} tabela(s) assinadas, ` +
      `${resultado.publicadas.length} publicadas, ${resultado.faltando.length} faltando.`,
  );
  process.exit(resultado.ok ? 0 : 1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main();
