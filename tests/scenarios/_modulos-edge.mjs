// Carregador dos módulos de `supabase/functions/**` para os harnesses de
// cenário, que rodam o código da edge em `vm` depois de transpilar o TS.
//
// Existe porque os resolvedores antigos de cada harness achatavam o caminho
// (`nome.slice(lastIndexOf('/') + 1)`), então `./contracts/_base.ts` virava
// `_shared/_base.ts` e estourava ENOENT assim que um módulo compartilhado
// passou a ter subpasta. Aqui o caminho é resolvido a partir do diretório de
// quem importa, que é como o Deno resolve.
//
// `npm:zod` e o zod de `deno.land/x` apontam para o zod instalado na raiz: o
// módulo de contrato não importa Zod (recebe a instância por parâmetro), então
// a versão da raiz serve para exercitar o mesmo código.

import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import { z } from 'zod';

const cache = new Map();

function transpilar(fonte) {
  return ts.transpileModule(fonte, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
}

/**
 * Carrega um módulo de `supabase/functions/**` e devolve seus exports.
 *
 * @param arquivo  caminho do `.ts`, relativo à raiz do repositório.
 * @param stubs    pares `trecho do import` → exports falsos, aplicados a
 *                 qualquer import cujo caminho contenha o trecho. Usados para
 *                 cortar rede, banco e servidor HTTP.
 * @param globais  globais extras do contexto do `vm`.
 */
export function carregarModuloEdge(arquivo, { stubs = {}, globais = {} } = {}) {
  const abs = path.normalize(arquivo);
  const emCache = cache.get(abs);
  if (emCache) return emCache;

  const dir = path.dirname(abs);
  const contexto = {
    exports: {},
    Response,
    Request,
    URL,
    URLSearchParams,
    AbortSignal,
    TextEncoder,
    TextDecoder,
    console,
    Deno: { env: { get: () => undefined } },
    ...globais,
    require: (caminho) => {
      const nome = String(caminho);
      if (/^npm:zod|deno\.land\/x\/zod/.test(nome)) return { z, default: z };
      for (const [trecho, valor] of Object.entries(stubs)) {
        if (nome.includes(trecho)) return valor;
      }
      if (!nome.startsWith('.')) throw new Error(`Dependência inesperada: ${nome}`);
      return carregarModuloEdge(path.join(dir, nome), { stubs, globais });
    },
  };
  contexto.module = { exports: contexto.exports };
  vm.runInNewContext(transpilar(readFileSync(abs, 'utf8')), contexto);
  cache.set(abs, contexto.exports);
  return contexto.exports;
}

/** Atalho para um módulo de `supabase/functions/_shared/`. */
export function carregarCompartilhado(modulo, opcoes) {
  return carregarModuloEdge(`supabase/functions/_shared/${modulo}.ts`, opcoes);
}

/**
 * Exports falsos dos módulos compartilhados que todo harness corta do mesmo
 * jeito, mais os de contrato, que são carregados de verdade.
 */
export function stubsDeContrato() {
  return {
    '_shared/contract-envelope': carregarCompartilhado('contract-envelope'),
    '_shared/edge-contracts': carregarCompartilhado('edge-contracts'),
    '_shared/zod-validate': carregarCompartilhado('zod-validate'),
  };
}
