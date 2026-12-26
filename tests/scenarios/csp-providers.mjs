import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(path, 'utf8');
const cloudflareCsp = read('public/_headers')
  .match(/^\s*Content-Security-Policy:\s*(.+)$/m)?.[1];
const vercelConfig = JSON.parse(read('vercel.json'));
const vercelCsp = vercelConfig.headers
  .flatMap((rule) => rule.headers)
  .find((header) => header.key.toLowerCase() === 'content-security-policy')?.value;

test('CSP é entregue com a mesma política em Cloudflare e Vercel', () => {
  assert.ok(cloudflareCsp, 'public/_headers deve declarar Content-Security-Policy');
  assert.equal(vercelCsp, cloudflareCsp, 'Vercel e Cloudflare não podem divergir na CSP');
  assert.equal(vercelConfig.headers[0]?.source, '/:path*');
});

// Netlify/Cloudflare Pages usam curinga (`/*`, `/assets/*`); a Vercel usa segmentos
// nomeados (`/:path*`). Mesma rota, sintaxe diferente.
const EQUIVALENCIA_DE_ROTA = new Map([
  ['/*', '/:path*'],
  ['/assets/*', '/assets/:path*'],
]);

function lerBlocosDoCloudflare(conteudo) {
  const blocos = new Map();
  let rota = null;
  for (const linha of conteudo.split('\n')) {
    if (linha.trim() === '' || linha.trimStart().startsWith('#')) continue;
    if (!linha.startsWith(' ')) {
      rota = EQUIVALENCIA_DE_ROTA.get(linha.trim()) ?? linha.trim();
      if (!blocos.has(rota)) blocos.set(rota, new Map());
      continue;
    }
    const separador = linha.indexOf(':');
    blocos.get(rota).set(linha.slice(0, separador).trim(), linha.slice(separador + 1).trim());
  }
  return blocos;
}

function lerBlocosDaVercel(config) {
  const blocos = new Map();
  for (const regra of config.headers) {
    if (!blocos.has(regra.source)) blocos.set(regra.source, new Map());
    for (const header of regra.headers) blocos.get(regra.source).set(header.key, header.value);
  }
  return blocos;
}

test('todos os cabeçalhos declarados para Cloudflare também são servidos pela Vercel', () => {
  const cloudflare = lerBlocosDoCloudflare(read('public/_headers'));
  const vercel = lerBlocosDaVercel(vercelConfig);
  for (const [rota, cabecalhos] of cloudflare) {
    const naVercel = vercel.get(rota);
    assert.ok(naVercel, `vercel.json não declara regra para ${rota} (a Vercel não lê public/_headers)`);
    for (const [chave, valor] of cabecalhos) {
      assert.equal(naVercel.get(chave), valor, `${rota} → ${chave} diverge entre Cloudflare e Vercel`);
    }
  }
});

// `immutable` nos assets impediria o navegador de revalidar até num reload forçado:
// num rollback o index.html antigo pediria chunks antigos e o par ficaria inconsistente.
// O nome do arquivo já leva hash (vite.config.ts não sobrescreve assetFileNames), então
// max-age longo sem `immutable` basta. No HTML, `no-store` tira a página do cache de
// voltar/avançar; `no-cache` já obriga revalidação a cada navegação. Em /sw.js e
// /manifest.json o `no-store` é proposital.
test('cache dos artefatos chega à Vercel: assets com hash, HTML revalidado, sw.js sem cache', () => {
  const vercel = lerBlocosDaVercel(vercelConfig);
  assert.equal(vercel.get('/assets/:path*')?.get('Cache-Control'), 'public, max-age=31536000');
  for (const rota of ['/sw.js', '/manifest.json']) {
    assert.equal(vercel.get(rota)?.get('Cache-Control'), 'no-cache, no-store, must-revalidate', rota);
  }
  for (const rota of ['/', '/index.html']) {
    assert.equal(vercel.get(rota)?.get('Cache-Control'), 'no-cache, must-revalidate', rota);
  }
});

test('CSP fecha vetores de execução e mantém somente transportes necessários', () => {
  assert.match(cloudflareCsp, /default-src 'self'/);
  assert.match(cloudflareCsp, /object-src 'none'/);
  assert.match(cloudflareCsp, /base-uri 'self'/);
  assert.match(cloudflareCsp, /frame-ancestors 'self'/);
  assert.match(cloudflareCsp, /connect-src[^;]*https:\/\/\*\.supabase\.co/);
  assert.match(cloudflareCsp, /connect-src[^;]*wss:\/\/\*\.supabase\.co/);
  assert.match(cloudflareCsp, /worker-src 'self' blob:/);
  assert.doesNotMatch(cloudflareCsp, /img-src[^;]*\bhttp:/);
  assert.doesNotMatch(cloudflareCsp, /script-src[^;]*'unsafe-eval'/);
});
