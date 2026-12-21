import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const RAIZ = resolve(__dirname, '../..');
const ler = (nome: string) => readFileSync(resolve(RAIZ, 'supabase/migrations', nome), 'utf8');

/** SQL sem os comentarios de cabecalho: as assercoes valem para o codigo executado. */
const semComentarios = (sql: string) =>
  sql
    .split('\n')
    .filter((linha) => !linha.trimStart().startsWith('--'))
    .join('\n');

const ARQUIVO = '20261219000000_plb40_restaura_escopo_do_insert_de_comentario.sql';
const CORRECAO = semComentarios(ler(ARQUIVO));
const REGRESSAO = semComentarios(ler('20261212270000_guardas_c44_c50_policies.sql'));
const ORIGINAL = semComentarios(ler('20261212200000_plb40_sicoob_order_comments.sql'));

describe('PLB-40 — escopo de pedido no INSERT de comentario', () => {
  it('recria a policy de INSERT com o EXISTS de sicoob_orders', () => {
    expect(CORRECAO).toMatch(
      /CREATE POLICY "sicoob_comments_insert_in_order_scope"[\s\S]*EXISTS \(\s*SELECT 1 FROM public\.sicoob_orders o\s*WHERE o\.id = order_id/,
    );
  });

  it('mantem a exigencia de autoria junto do escopo', () => {
    expect(CORRECAO).toMatch(/WITH CHECK \(\s*author_id = \(SELECT auth\.uid\(\)\)\s*AND EXISTS/);
  });

  it('respeita a clausula c44: nenhum auth.uid() cru no predicado', () => {
    // c44 do aplicador: o initplan precisa estar em subconsulta. Vale para o
    // predicado da policy; o COMMENT ON TABLE cita auth.uid() em prosa.
    const policy = CORRECAO.match(/CREATE POLICY[\s\S]*?\n  \);/)?.[0];
    expect(policy).toBeDefined();
    expect((policy as string).replace(/\(SELECT auth\.uid\(\)\)/g, '')).not.toMatch(/auth\.uid\(\)/);
  });

  it('respeita a clausula c50: a policy declara TO authenticated', () => {
    expect(CORRECAO).toMatch(/FOR INSERT TO authenticated/);
  });

  it('e idempotente', () => {
    expect(CORRECAO).toMatch(
      /DROP POLICY IF EXISTS "sicoob_comments_insert_in_order_scope" ON public\.sicoob_order_comments;/,
    );
  });

  it('nao mexe nas outras 4 policies da tabela', () => {
    for (const outra of [
      'sicoob_comments_select_in_order_scope',
      'sicoob_comments_update_self',
      'sicoob_comments_delete_self_or_admin',
      'sicoob_comments_deny_anon',
    ]) {
      expect(CORRECAO).not.toContain(outra);
    }
  });

  it('documenta a regressao que corrige: a 20261212270000 perdeu o EXISTS', () => {
    // Catraca de historia: se alguem "consertar" a 20261212270000 editando o
    // arquivo (migration mesclada e imutavel), este teste avisa.
    const insercaoDaRegressao = REGRESSAO.match(
      /CREATE POLICY "sicoob_comments_insert_in_order_scope"[\s\S]*?\);/,
    )?.[0];
    expect(insercaoDaRegressao).toBeDefined();
    expect(insercaoDaRegressao).not.toContain('sicoob_orders');

    const insercaoOriginal = ORIGINAL.match(
      /CREATE POLICY "sicoob_comments_insert_in_order_scope"[\s\S]*?\);/,
    )?.[0];
    expect(insercaoOriginal).toContain('sicoob_orders');
  });

  it('esta na allowlist de aplicacao com o sha256 do arquivo', () => {
    const aplicador = readFileSync(resolve(RAIZ, 'scripts/db/apply-sicoob-migrations.mjs'), 'utf8');
    const sha = createHash('sha256').update(readFileSync(resolve(RAIZ, 'supabase/migrations', ARQUIVO))).digest('hex');
    expect(aplicador).toContain(`supabase/migrations/${ARQUIVO}`);
    expect(aplicador).toContain(sha);
  });
});
