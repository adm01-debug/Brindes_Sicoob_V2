import assert from 'node:assert/strict';
import test from 'node:test';
import { classificar, montarResumo, severidadeDe } from './edge-published-drift-gate.mjs';

test('estado desconhecido vira bloqueio em vez de passar calado', () => {
  assert.equal(severidadeDe('estado-que-nao-existe'), 'bloqueio');
  assert.equal(severidadeDe('equivalente'), 'ok');
  assert.equal(severidadeDe('repo-a-frente'), 'ok');
});

test('relatório equivalente não falha', () => {
  const r = classificar([{ slug: 'a', estado: 'equivalente' }, { slug: 'b', estado: 'repo-a-frente' }]);
  assert.equal(r.falha, false);
  assert.equal(r.grupos.ok.length, 2);
});

test('função não colhida falha: nada se conclui sobre ela', () => {
  const r = classificar([{ slug: 'a', estado: 'nao-colhida' }]);
  assert.equal(r.falha, true);
  assert.deepEqual(r.bloqueios, ['a (nao-colhida)']);
});

test('símbolo só em produção falha como alerta de edição direta', () => {
  const r = classificar([{ slug: 'x', estado: 'simbolo-so-em-producao' }]);
  assert.equal(r.falha, true);
  assert.equal(r.alertas.length, 1);
});

test('valor a classificar é aviso e não falha', () => {
  const r = classificar([{ slug: 'y', estado: 'a-classificar' }]);
  assert.equal(r.falha, false);
  assert.deepEqual(r.avisos, ['y (a-classificar)']);
});

test('resumo lista cada severidade com a contagem', () => {
  const r = classificar([
    { slug: 'a', estado: 'ausente-no-repo' },
    { slug: 'b', estado: 'equivalente' },
  ]);
  const resumo = montarResumo(r, 2);
  assert.match(resumo, /Módulos comparados: \*\*2\*\*/);
  assert.match(resumo, /a \(ausente-no-repo\)/);
  assert.match(resumo, /exige decisão antes de publicar/);
});
