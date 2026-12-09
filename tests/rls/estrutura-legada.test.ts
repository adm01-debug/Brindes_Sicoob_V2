/**
 * RLS — legados de singulares (`singulares`, `pa_singularidades`, `pontos_atendimento`)
 *
 * Contrato da migration `20261209220000_reconciliacao_estrutura_legada_policy_sem_funcao.sql`:
 *   - leitura das duas tabelas com policy aberta (`... OR (true AND true)`) passa a ser
 *     só de supervisor ou acima, para authenticated; anon e PUBLIC sem acesso nenhum;
 *   - a RPC `reconciliar_estrutura_legada` é somente leitura e recusa quem não é supervisor;
 *   - a migration nunca altera dado nem faz DROP/DELETE/INSERT/UPDATE (decisão do dono).
 * O comportamento real foi exercitado num Postgres 16 descartável na PR.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const SQL = readFileSync('supabase/migrations/20261209220000_reconciliacao_estrutura_legada_policy_sem_funcao.sql', 'utf8');
const SQL_SEM_COMENTARIO = SQL.replace(/^--.*$/gm, '');
const TABELAS = ['singulares', 'pa_singularidades', 'pontos_atendimento'];

describe('policies das tabelas legadas', () => {
  it('reescreve no lugar as duas policies de SELECT abertas a anon (sem DROP: a guarda exige 221 sicoob_merged_*)', () => {
    expect(SQL_SEM_COMENTARIO).toMatch(/ALTER POLICY "sicoob_merged_22fc7a23606ab25d_select" ON public\.pa_singularidades/);
    expect(SQL_SEM_COMENTARIO).toMatch(/ALTER POLICY "sicoob_merged_accc35cdfa70dbbe_select" ON public\.pontos_atendimento/);
    expect(SQL_SEM_COMENTARIO).not.toMatch(/DROP POLICY/i);
    expect(SQL_SEM_COMENTARIO).not.toMatch(/CREATE POLICY/i);
  });

  it('a nova condição é só supervisor ou acima, sem função (c50) e com auth.uid() embrulhado', () => {
    const alteradas = SQL_SEM_COMENTARIO.match(/ALTER POLICY[\s\S]*?\)\);/g) ?? [];
    expect(alteradas).toHaveLength(2);
    for (const p of alteradas) {
      expect(p).toMatch(/user_roles\.user_id = \(SELECT auth\.uid\(\)\)/);
      for (const papel of ['dev', 'supervisor', 'admin', 'manager']) {
        expect(p).toContain(`'${papel}'::public.app_role`);
      }
      // policy com role public não pode depender de função sem EXECUTE para anon (guarda c50)
      expect(p).not.toMatch(/is_supervisor_or_above|has_role\s*\(/);
      expect(p).not.toMatch(/\bTO\b/); // mantém os roles originais: o piso de policies public da guarda não cai
    }
  });

  it('nunca usa has_role cru, papel direto nem USING (true)', () => {
    expect(SQL_SEM_COMENTARIO).not.toMatch(/has_role\s*\(/i);
    expect(SQL_SEM_COMENTARIO).not.toMatch(/role\s*=\s*'admin'/i);
    expect(SQL_SEM_COMENTARIO).not.toMatch(/USING\s*\(\s*true\s*\)/i);
  });

  it.each(TABELAS)('%s: PUBLIC e anon perdem todo acesso', (tabela) => {
    expect(SQL_SEM_COMENTARIO).toMatch(new RegExp(`REVOKE ALL ON TABLE public\\.${tabela} FROM PUBLIC`));
    expect(SQL_SEM_COMENTARIO).toMatch(new RegExp(`REVOKE ALL ON TABLE public\\.${tabela} FROM anon`));
  });
});

describe('migration não mexe em dado nem derruba tabela', () => {
  it('sem DROP TABLE, DELETE, INSERT, UPDATE nem TRUNCATE', () => {
    expect(SQL_SEM_COMENTARIO).not.toMatch(/\bDROP\s+TABLE\b/i);
    expect(SQL_SEM_COMENTARIO).not.toMatch(/\bDELETE\s+FROM\b/i);
    expect(SQL_SEM_COMENTARIO).not.toMatch(/\bINSERT\s+INTO\b/i);
    expect(SQL_SEM_COMENTARIO).not.toMatch(/\bUPDATE\s+public\./i);
    expect(SQL_SEM_COMENTARIO).not.toMatch(/\bTRUNCATE\b/i);
  });

  it('sem BEGIN/COMMIT/CONCURRENTLY (o runner abre a transação)', () => {
    expect(SQL_SEM_COMENTARIO).not.toMatch(/^\s*(BEGIN|COMMIT)\s*;/im);
    expect(SQL_SEM_COMENTARIO).not.toMatch(/CONCURRENTLY/i);
  });
});

describe('RPC reconciliar_estrutura_legada', () => {
  it('é STABLE, SECURITY DEFINER com search_path fixo', () => {
    expect(SQL_SEM_COMENTARIO).toMatch(
      /FUNCTION public\.reconciliar_estrutura_legada\(\)[\s\S]*?STABLE\s+SECURITY DEFINER\s+SET search_path TO 'pg_catalog', 'public'/,
    );
  });

  it('recusa quem não é supervisor ou acima antes de ler qualquer tabela', () => {
    const corpo = SQL_SEM_COMENTARIO.slice(SQL_SEM_COMENTARIO.indexOf('BEGIN'));
    const guarda = corpo.indexOf('is_supervisor_or_above((SELECT auth.uid()))');
    expect(guarda).toBeGreaterThan(-1);
    expect(guarda).toBeLessThan(corpo.indexOf('public.sicoob_centrais'));
    expect(corpo).toMatch(/RAISE EXCEPTION 'acesso negado' USING ERRCODE = '42501'/);
  });

  it('EXECUTE só para authenticated e service_role; anon e PUBLIC revogados', () => {
    expect(SQL_SEM_COMENTARIO).toMatch(/REVOKE ALL ON FUNCTION public\.reconciliar_estrutura_legada\(\) FROM PUBLIC/);
    expect(SQL_SEM_COMENTARIO).toMatch(/REVOKE ALL ON FUNCTION public\.reconciliar_estrutura_legada\(\) FROM anon/);
    const grants = SQL_SEM_COMENTARIO.match(/GRANT EXECUTE ON FUNCTION public\.reconciliar_estrutura_legada\(\) TO [a-z_]+;/g) ?? [];
    expect(grants).toEqual([
      'GRANT EXECUTE ON FUNCTION public.reconciliar_estrutura_legada() TO authenticated;',
      'GRANT EXECUTE ON FUNCTION public.reconciliar_estrutura_legada() TO service_role;',
    ]);
  });
});
