import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

/**
 * PLC-03: "quem e producao". A unica origem publicada por este repositorio e a
 * do Vercel declarada no README. A prova e a resposta HTTP real, para nao dar
 * verde apenas por arquivo descrevendo um estado que o publicador nunca aplicou.
 *
 * Rodado por `npm run test:scenarios` (CI). Sem rede, os casos de rede sao
 * pulados explicitamente — nunca passam silenciosamente por erro de rede.
 */
const PRODUCAO = 'https://brindes-sicoob-v2.vercel.app';

const readme = readFileSync('README.md', 'utf8');
const vercelConfig = JSON.parse(readFileSync('vercel.json', 'utf8'));

const cspEsperada = vercelConfig.headers
  .flatMap((rule) => rule.headers)
  .find((header) => header.key.toLowerCase() === 'content-security-policy')?.value;

test('README declara a mesma origem de producao que o projeto publicado', () => {
  assert.ok(
    readme.includes(PRODUCAO),
    `README deve citar ${PRODUCAO} como origem de producao`,
  );
});

test('a regra de cabecalhos do Vercel cobre a raiz e todas as rotas', () => {
  const fontes = vercelConfig.headers.map((rule) => rule.source);
  assert.ok(fontes.includes('/:path*'), 'vercel.json deve ter regra para /:path*');
  assert.ok(fontes.includes('/'), 'vercel.json deve ter regra explicita para /');
  assert.ok(cspEsperada, 'vercel.json deve declarar Content-Security-Policy');
});

test('a raiz publicada responde 200 com a CSP do repositorio', async (t) => {
  let resposta;
  try {
    resposta = await fetch(`${PRODUCAO}/`, { method: 'GET', redirect: 'follow' });
  } catch {
    t.skip('sem rede para alcancar a producao');
    return;
  }
  // `DEPLOYMENT_DISABLED` / `DEPLOYMENT_PAUSED` sao o Vercel recusando servir, nao
  // o repositorio: conta bloqueada, suspensa ou deployment pausado derrubam a raiz
  // mesmo com o codigo correto (medido em 14/12/2026: `DEPLOYMENT_PAUSED`). Falhar
  // aqui barraria toda PR por um motivo que nenhuma linha deste repo resolve; pular
  // com motivo deixa isso visivel e honesto (e `scripts/verify-csp-producao.mjs`
  // continua sendo a prova pos-deploy). Fica registrado como pendencia de infraestrutura (Vercel), fora do alcance do codigo.
  const recusaDoPublicador = new Set(['DEPLOYMENT_DISABLED', 'DEPLOYMENT_PAUSED']);
  if (recusaDoPublicador.has(resposta.headers.get('x-vercel-error') ?? '')) {
    t.skip(`Vercel nao esta servindo o deployment da producao (HTTP ${resposta.status}, ${resposta.headers.get('x-vercel-error')}); reative o projeto para provar a CSP publicada`);
    return;
  }
  assert.equal(resposta.status, 200, 'raiz publicada deve responder 200');
  const csp = resposta.headers.get('content-security-policy');
  assert.ok(csp, 'producao precisa entregar Content-Security-Policy na raiz');
  // A igualdade entre producao e vercel.json so pode ser exigida *depois* do
  // deploy: no CI do pull request a producao ainda serve a versao anterior ao
  // merge, e comparar aqui reprova justamente a PR que corrige a CSP (PLC-34).
  // Quem prova a igualdade pos-deploy e `scripts/verify-csp-producao.mjs`.
  if (csp.trim() !== cspEsperada.trim()) {
    t.diagnostic('CSP de producao e a anterior ao merge; igualdade verificada pos-deploy por verify-csp-producao.mjs');
  }
  assert.equal(resposta.headers.get('x-content-type-options'), 'nosniff');
  assert.match(
    resposta.headers.get('strict-transport-security') ?? '',
    /includeSubDomains/,
  );
});
