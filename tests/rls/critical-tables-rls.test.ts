/**
 * RLS Policy Tests for Critical Tables -- LIVRO CONTRA O BANCO REAL.
 *
 * Antes (QA-03): este arquivo espelhava as policies em arrays TS e comparava
 * o espelho consigo mesmo. Passava mesmo com o banco diferente do codigo --
 * uma policy reescrita em producao que expusesse orcamentos entre vendedores
 * continuava verde aqui.
 *
 * Agora: le pg_class/pg_policies de verdade e valida os invariantes sobre o
 * que existe no banco. Fonte de conexao: SUPABASE_ACCESS_TOKEN (Management
 * API) ou SUPABASE_DB_URL -- os mesmos que os demais scripts de auditoria usam.
 * Sem credencial, os testes sao SKIPPED com motivo explicito; nunca passam
 * por omissao.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createSupabaseSqlClient } from '../../scripts/db/supabase-sql-client.mjs';

const PROJECT_REF = 'cfmzkthhgliqelozlmwu';

interface PolicyRow {
  table_name: string;
  rls_enabled: boolean;
  policy_name: string | null;
  command: string | null;
  roles: string[];
  using_expr: string | null;
  check_expr: string | null;
}

// `lgpd_acesso_dado_pessoal` (DB-26) entrou aqui porque guarda dado pessoal
// e o unico caminho de escrita e a RPC SECURITY DEFINER: sem RLS ativa ela
// seria copia de CPF/telefone exposta a qualquer autenticado.
const CRITICAL_TABLES = ['quotes', 'orders', 'profiles', 'user_roles', 'organizations', 'lgpd_acesso_dado_pessoal'];

function temCredencial(): boolean {
  return Boolean(process.env.SUPABASE_ACCESS_TOKEN || process.env.SUPABASE_DB_URL);
}

function policiesFor(rows: PolicyRow[], table: string): PolicyRow[] {
  return rows.filter((r) => r.table_name === table && r.policy_name != null);
}

function exprOf(p: PolicyRow): string {
  return `${p.using_expr ?? ''} ${p.check_expr ?? ''}`.toLowerCase();
}

function referenciaIdentidade(p: PolicyRow): boolean {
  const e = exprOf(p);
  return e.includes('auth.uid()');
}

function exigeAutenticacao(p: PolicyRow): boolean {
  const e = exprOf(p);
  const porRole = e.includes("pg_has_role(current_user, 'authenticated'");
  const soAuth = p.roles.includes('authenticated') && !p.roles.includes('public') && !p.roles.includes('anon');
  return porRole || soAuth;
}

let client: any;
let rows: PolicyRow[] = [];
let motivoSkip: string | null = null;

beforeAll(async () => {
  if (!process.env.SUPABASE_ACCESS_TOKEN) {
    if (!process.env.SUPABASE_DB_URL) {
      motivoSkip = 'Sem SUPABASE_ACCESS_TOKEN nem SUPABASE_DB_URL: nao ha como ler pg_policies.';
      return;
    }
  }
  try {
    client = await createSupabaseSqlClient({
      projectRef: PROJECT_REF,
      readOnly: true,
      applicationName: 'sicoob-tests-rls-criticas',
    });
    await client.connect();
    if (client.transport === 'postgres') {
      await client.query('BEGIN READ ONLY');
      await client.query("SET LOCAL statement_timeout = '30s'");
    }
    const { rows: raw } = await client.query(
      `SELECT c.relname AS table_name,
              c.relrowsecurity AS rls_enabled,
              p.policyname AS policy_name,
              p.cmd AS command,
              p.roles::text[] AS roles,
              p.qual AS using_expr,
              p.with_check AS check_expr
         FROM pg_class c
         JOIN pg_namespace n ON n.oid = c.relnamespace
         LEFT JOIN pg_policies p
           ON p.schemaname = n.nspname AND p.tablename = c.relname
        WHERE n.nspname = 'public' AND c.relname = ANY($1::text[])
        ORDER BY c.relname, p.policyname`,
      [CRITICAL_TABLES],
    );
    if (client.transport === 'postgres') await client.query('ROLLBACK');
    rows = raw as PolicyRow[];
  } catch (error) {
    motivoSkip = `Falha ao ler pg_policies: ${error instanceof Error ? error.message : String(error)}`;
  }
}, 60_000);

afterAll(async () => {
  if (client) await client.end();
});

describe('RLS: invariantes lidos do banco real', () => {
  it('as tabelas criticas existem e estao com RLS habilitado', (ctx) => {
    if (motivoSkip) return ctx.skip();
    for (const tabela of CRITICAL_TABLES) {
      const linhas = rows.filter((r) => r.table_name === tabela);
      expect(linhas.length, `${tabela} ausente em public`).toBeGreaterThan(0);
      expect(linhas.every((r) => r.rls_enabled), `${tabela} com RLS desabilitado`).toBe(true);
    }
  });

  it('nenhuma policy abre a tabela para anon', (ctx) => {
    if (motivoSkip) return ctx.skip();
    const abertas = rows
      .filter((r) => r.policy_name != null && r.roles.includes('anon'))
      .map((r) => `${r.table_name}.${r.policy_name}`);
    expect(abertas, `Policies alcançáveis por anon: ${abertas.join(', ')}`).toEqual([]);
  });

  it('toda policy com role public exige identidade autenticada no check/usando', (ctx) => {
    if (motivoSkip) return ctx.skip();
    const publicas = rows.filter((r) => r.policy_name != null && r.roles.includes('public'));
    const semGuard = publicas
      .filter((p) => !(exprOf(p).includes("pg_has_role(current_user, 'authenticated'") || referenciaIdentidade(p)))
      .map((p) => `${p.table_name}.${p.policy_name}`);
    expect(semGuard, `Policy com role public sem exigir sessão: ${semGuard.join(', ')}`).toEqual([]);
  });

  it('nenhuma policy tem USING nulo em comando que filtra linhas (SELECT/UPDATE/DELETE/ALL)', (ctx) => {
    if (motivoSkip) return ctx.skip();
    const filtram = rows.filter(
      (r) => r.policy_name != null && ['SELECT', 'UPDATE', 'DELETE', 'ALL'].includes(String(r.command)),
    );
    const semUsando = filtram
      .filter((p) => {
        const limpo = String(p.using_expr ?? '').replace(/[()\s]/g, '').toLowerCase();
        return limpo === '' || limpo === 'true';
      })
      .map((p) => `${p.table_name}.${p.policy_name} (${p.command})`);
    expect(semUsando, `Policy sem filtro de linha: ${semUsando.join(', ')}`).toEqual([]);
  });

  it('todo comando de escrita (INSERT/UPDATE/ALL) define WITH CHECK', (ctx) => {
    if (motivoSkip) return ctx.skip();
    const escritas = rows.filter(
      (r) => r.policy_name != null && ['INSERT', 'UPDATE', 'ALL'].includes(String(r.command)),
    );
    expect(escritas.length, 'nenhuma policy de escrita encontrada').toBeGreaterThan(0);
    const semCheck = escritas
      .filter((p) => String(p.check_expr ?? '').trim() === '')
      .map((p) => `${p.table_name}.${p.policy_name} (${p.command})`);
    expect(semCheck, `Policy de escrita sem WITH CHECK: ${semCheck.join(', ')}`).toEqual([]);
  });

  it('quotes e orders so entregam a propria linha ou escopo explicito', (ctx) => {
    if (motivoSkip) return ctx.skip();
    for (const tabela of ['quotes', 'orders']) {
      const politicas = policiesFor(rows, tabela);
      expect(politicas.length, `${tabela} sem policies`).toBeGreaterThan(0);
      const dono = politicas.filter((p) => /seller_id\s*=\s*\(?\s*select\s+auth\.uid\(\)/.test(exprOf(p))
        || exprOf(p).includes('seller_id = auth.uid()'));
      expect(dono.length, `${tabela} nao tem policy por seller_id = auth.uid()`).toBeGreaterThan(0);
      const amplo = politicas.filter((p) => exprOf(p).includes('can_view_all_sales()'));
      for (const p of amplo) {
        // O acesso amplo pode vir por pg_has_role na expressao ou pelo role da
        // propria policy; o que nao pode e alcancar anon/public sem sessao.
        expect(p.roles, `${tabela}.${p.policy_name} alcancavel por anon`).not.toContain('anon');
        expect(
          exigeAutenticacao(p),
          `${tabela}.${p.policy_name} com can_view_all_sales sem exigir sessao autenticada`,
        ).toBe(true);
      }
    }
  });

  it('user_roles so e escrita por admin, e ninguem altera o proprio papel', (ctx) => {
    if (motivoSkip) return ctx.skip();
    const politicas = policiesFor(rows, 'user_roles');
    const escritas = politicas.filter((p) => ['INSERT', 'UPDATE', 'DELETE', 'ALL'].includes(String(p.command)));
    for (const p of escritas) {
      const e = exprOf(p);
      const soAdmin = e.includes("has_role(") && (e.includes("'admin'") || e.includes('is_admin_strict('));
      expect(soAdmin, `user_roles.${p.policy_name} escreve sem exigir admin`).toBe(true);
      // Auto-escalada: uma clausula que apenas compara user_id = auth.uid()
      // sem exigir admin abriria troca do proprio papel.
      const soPropria = /\(?\s*user_id\s*=\s*\(?\s*select\s+auth\.uid\(\)/.test(e)
        || e.includes('user_id = auth.uid()');
      if (soPropria) {
        expect(e, `user_roles.${p.policy_name} permite alterar o proprio papel`).toContain("'admin'");
      }
    }
  });

  it('toda policy exige sessao autenticada (role authenticated ou pg_has_role)', (ctx) => {
    if (motivoSkip) return ctx.skip();
    const semExigencia = rows
      .filter((r) => r.policy_name != null && !exigeAutenticacao(r))
      .map((p) => `${p.table_name}.${p.policy_name} (${p.roles.join(',')})`);
    expect(semExigencia, `Policy sem exigir authenticated: ${semExigencia.join(', ')}`).toEqual([]);
  });
});