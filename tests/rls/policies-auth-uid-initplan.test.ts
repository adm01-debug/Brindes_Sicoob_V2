/**
 * RLS — `auth.uid()` embrulhado nas policies de PLB-40 e PLB-18
 *
 * Contrato da migration
 * `20261219010000_plb18_plb40_auth_uid_por_linha_nas_policies.sql`:
 *   - nenhuma policy recriada deixa `auth.uid()` solto (lint Supabase
 *     `auth_rls_initplan`: solto, o Postgres reavalia linha a linha);
 *   - `art_file_attachments_select_scope` volta com `TO authenticated`, como
 *     producao tem (o arquivo de 20261212230000 criou sem `TO`, ou seja PUBLIC,
 *     e `anon` tem GRANT de SELECT na tabela);
 *   - `sicoob_comments_delete_self_or_admin` mantem `admin` OU `dev` -- so o
 *     embrulho muda, porque trocar por helper semantico ampliaria o acesso
 *     (`is_supervisor_or_above` tambem passa supervisor e manager);
 *   - a migration NAO toca `sicoob_comments_insert_in_order_scope`: aquela
 *     policy e assunto da PR #1112 (DB-46), que restaura o `EXISTS` de escopo.
 *     Duas migrations recriando a mesma policy disputariam a ordem de
 *     aplicacao, e a ultima a rodar venceria.
 *
 * O teste e estatico de proposito: migration mesclada e imutavel, entao o que
 * precisa de guarda e o texto que vai para producao.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const CAMINHO =
  'supabase/migrations/20261219010000_plb18_plb40_auth_uid_por_linha_nas_policies.sql';
const SQL = readFileSync(CAMINHO, 'utf8').replace(/^\s*--.*$/gm, '');

/** Corpo de um `CREATE POLICY "<nome>" ... ;`, sem comentario. */
function policy(nome: string): string {
  const achado = SQL.match(
    new RegExp(`CREATE POLICY "${nome}"[\\s\\S]*?;\\s*(?=\\n|$)`),
  );
  expect(achado, `policy ${nome} nao esta na migration`).not.toBeNull();
  return achado![0];
}

describe('policies de PLB-40/PLB-18 — auth.uid() por query, nao por linha', () => {
  it('nenhuma policy recriada deixa auth.uid() solto', () => {
    const soltos = SQL.match(/(?<!\(SELECT )auth\.uid\(\)/g) ?? [];
    expect(soltos).toEqual([]);
  });

  it('recria exatamente as 6 policies divergentes, e nenhuma a mais', () => {
    const nomes = [...SQL.matchAll(/CREATE POLICY "([^"]+)"/g)].map((m) => m[1]);
    expect(nomes).toEqual([
      'sicoob_comments_update_self',
      'sicoob_comments_delete_self_or_admin',
      'art_file_attachments_select_scope',
      'Users insert own art files',
      'Users update own art files',
      'Users delete own art files',
    ]);
  });

  it('nao toca o INSERT de comentario (assunto da PR #1112 / DB-46)', () => {
    expect(SQL).not.toMatch(/sicoob_comments_insert_in_order_scope/);
  });

  it('todo CREATE vem com DROP IF EXISTS antes (idempotente)', () => {
    const criadas = [...SQL.matchAll(/CREATE POLICY "([^"]+)"/g)].map((m) => m[1]);
    const dropadas = [...SQL.matchAll(/DROP POLICY IF EXISTS "([^"]+)"/g)].map(
      (m) => m[1],
    );
    expect(dropadas).toEqual(criadas);
  });

  it('a leitura de arte por escopo de item volta restrita a authenticated', () => {
    const p = policy('art_file_attachments_select_scope');
    expect(p).toMatch(/FOR SELECT TO authenticated/);
    expect(p).toMatch(/public\.can_manage_quotes\(\(SELECT auth\.uid\(\)\)\)/);
    expect(p).toMatch(/q\.seller_id = \(SELECT auth\.uid\(\)\)/);
  });

  it('o DELETE de comentario mantem autor, admin e dev', () => {
    const p = policy('sicoob_comments_delete_self_or_admin');
    expect(p).toMatch(/author_id = \(SELECT auth\.uid\(\)\)/);
    expect(p).toMatch(/has_role\(\(SELECT auth\.uid\(\)\), 'admin'::app_role\)/);
    expect(p).toMatch(/has_role\(\(SELECT auth\.uid\(\)\), 'dev'::app_role\)/);
  });

  it('o UPDATE de comentario segue preso ao autor nos dois lados', () => {
    const p = policy('sicoob_comments_update_self');
    expect(p).toMatch(/USING \(author_id = \(SELECT auth\.uid\(\)\)\)/);
    expect(p).toMatch(/WITH CHECK \(author_id = \(SELECT auth\.uid\(\)\)\)/);
  });
});
