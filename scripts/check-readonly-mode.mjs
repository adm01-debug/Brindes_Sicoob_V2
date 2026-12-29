#!/usr/bin/env node
/**
 * DOC-35 — o modo leitura não pode ser decorativo nem acidental.
 *
 * Duas falhas que custam caro e são invisíveis na revisão:
 *
 * 1. Flag gravada e não lida. É o bug do ADM-19/DOC-37 repetido: o admin
 *    desliga "Modo leitura" no painel e nada muda. Toda chave de
 *    `SYSTEM_FEATURES` precisa aparecer fora do próprio catálogo.
 * 2. `public/maintenance.json` commitado. O arquivo liga o modo leitura em
 *    produção para todo mundo. É um estado de incidente: entra no deploy e sai
 *    no deploy seguinte, nunca fica no repositório.
 *
 * Uso: node scripts/check-readonly-mode.mjs [--json]
 */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const CATALOGO = join(raiz, 'src/lib/system-features.ts');
const ARQUIVO_MANUTENCAO = join(raiz, 'public/maintenance.json');
const PASTAS_VARRIDAS = ['src', 'supabase/functions', 'scripts'];
const EXTENSOES = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs']);

function listar(dir) {
  if (!existsSync(dir)) return [];
  const saida = [];
  for (const nome of readdirSync(dir)) {
    if (nome === 'node_modules' || nome.startsWith('.')) continue;
    const completo = join(dir, nome);
    const info = statSync(completo);
    if (info.isDirectory()) saida.push(...listar(completo));
    else if (EXTENSOES.has(nome.slice(nome.lastIndexOf('.')))) saida.push(completo);
  }
  return saida;
}

function chavesDoCatalogo() {
  const texto = readFileSync(CATALOGO, 'utf8');
  const bloco = /export type SystemFeatureKey =([\s\S]*?);/.exec(texto);
  if (!bloco) return null;
  return [...bloco[1].matchAll(/"(feature_[a-z_]+)"/g)].map((m) => m[1]);
}

function lerArquivos() {
  const arquivos = [];
  for (const pasta of PASTAS_VARRIDAS) arquivos.push(...listar(join(raiz, pasta)));
  return arquivos.map((caminho) => ({
    caminho,
    relativo: relative(raiz, caminho).replaceAll('\\', '/'),
    texto: readFileSync(caminho, 'utf8'),
  }));
}

export function verificar({ arquivos, chaves, arquivoManutencaoExiste } = {}) {
  const achados = [];
  const arquivosLidos = arquivos ?? lerArquivos();
  const listaChaves = chaves ?? chavesDoCatalogo();
  const manutencaoExiste = arquivoManutencaoExiste ?? existsSync(ARQUIVO_MANUTENCAO);

  if (!listaChaves) {
    achados.push({
      tipo: 'catalogo-ilegivel',
      mensagem: 'Não foi possível ler `SystemFeatureKey` em src/lib/system-features.ts.',
    });
    return achados;
  }

  // 1) toda chave do catálogo precisa ter ao menos um leitor fora do catálogo
  const consumidores = new Map();
  for (const arquivo of arquivosLidos) {
    if (arquivo.relativo === 'src/lib/system-features.ts') continue;
    for (const chave of listaChaves) {
      if (!arquivo.texto.includes(chave)) continue;
      if (!consumidores.has(chave)) consumidores.set(chave, []);
      consumidores.get(chave).push(arquivo.relativo);
    }
  }
  for (const chave of listaChaves) {
    if (!consumidores.has(chave)) {
      achados.push({
        tipo: 'flag-sem-leitor',
        chave,
        mensagem: `\`${chave}\` está no catálogo e nenhum código a lê: desligar no painel não muda nada.`,
      });
    }
  }

  // 2) o arquivo de manutenção não pode viver no repositório
  if (manutencaoExiste) {
    achados.push({
      tipo: 'manutencao-commitada',
      mensagem:
        '`public/maintenance.json` está no repositório. Ele põe o sistema em modo leitura em produção ' +
        'para todos; deve entrar no deploy do incidente e sair no deploy seguinte.',
    });
  }

  return achados;
}

const executadoDiretamente = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];

if (executadoDiretamente) {
  const achados = verificar();
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify({ achados }, null, 2));
  } else if (achados.length === 0) {
    console.log('Modo leitura: toda flag do catálogo tem leitor e nenhum arquivo de manutenção está commitado.');
  } else {
    console.error(`Modo leitura: ${achados.length} achado(s).`);
    for (const achado of achados) console.error(`  - ${achado.mensagem}`);
  }
  process.exit(achados.length === 0 ? 0 : 1);
}
