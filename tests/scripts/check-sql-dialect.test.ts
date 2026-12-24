import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { analisarDialeto } from '../../scripts/check-sql-dialect.mjs';

const MIGRATIONS = join(process.cwd(), 'supabase/migrations');

const regras = (sql: string) => (analisarDialeto('m.sql', sql) as { rule: string }[]).map((a) => a.rule);

describe('check-sql-dialect', () => {
  it('aceita SQL comum de migration', () => {
    const sql = [
      'CREATE TABLE public.t (id uuid PRIMARY KEY, nome text NOT NULL);',
      "INSERT INTO public.t VALUES ('a (b', 'c)');",
      '-- comentario com ( parentese solto',
      '/* bloco ( aberto */',
      'CREATE INDEX CONCURRENTLY idx ON public.t (nome);',
    ].join('\n');
    expect(regras(sql)).toEqual([]);
  });

  it('aceita função plpgsql com IF/END IF e SET search_path', () => {
    const sql = `CREATE OR REPLACE FUNCTION public.f()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF true THEN
    PERFORM 1;
  END IF;
END;
$function$;`;
    expect(regras(sql)).toEqual([]);
  });

  it('pegou tag de bloco trocada', () => {
    const sql = 'AS $function$\nBEGIN\n  PERFORM 1;\nEND;\n$fn$;';
    expect(regras(sql)).toContain('tag-de-bloco-desbalanceada');
  });

  it('aceita tag aninhada (DO $$ ... $cron$ ... $cron$ ... $$;)', () => {
    const sql = `DO $$
BEGIN
  IF true THEN
    PERFORM cron.schedule('x', '* * * * *', $cron$SELECT 1;$cron$);
  END IF;
END $$;`;
    expect(regras(sql)).toEqual([]);
  });

  it('pegou tag aberta e nunca fechada', () => {
    expect(regras('CREATE FUNCTION public.f() RETURNS void AS $corpo$ SELECT 1;')).toContain('tag-de-bloco-desbalanceada');
  });

  it('pegou IF sem END IF', () => {
    const sql = `CREATE FUNCTION public.f() RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF true THEN
    PERFORM 1;
END;
$$;`;
    expect(regras(sql)).toContain('if-sem-end-if');
  });

  it('pegou parentese sem fechar', () => {
    expect(regras('CREATE TABLE public.t (id int;')).toContain('parenteses-desbalanceados');
  });

  it('pegou comentario de bloco nao fechado', () => {
    expect(regras('/* abre\nSELECT 1;')).toContain('comentario-nao-fechado');
  });

  it.each([
    ['AUTO_INCREMENT', 'CREATE TABLE t (id int AUTO_INCREMENT);'],
    ['IFNULL', 'SELECT IFNULL(a, 0) FROM t;'],
    ['GETDATE', 'SELECT GETDATE();'],
    ['datetime', 'CREATE TABLE t (d datetime);'],
    ['SELECT TOP', 'SELECT TOP 10 * FROM t;'],
  ])('pegou dialeto errado: %s', (_nome, sql) => {
    expect(regras(sql)).toContain('dialeto-errado');
  });

  it('nao acusa ILIKE como funcao', () => {
    expect(regras("SELECT * FROM t WHERE nome ILIKE '%a%';")).toEqual([]);
  });

  it('respeita a allowlist da linha', () => {
    const sql = '-- sql-dialect-allow: legado do importador MySQL\nCREATE TABLE t (id int AUTO_INCREMENT);';
    expect(regras(sql)).toEqual([]);
  });

  it('as 755 migrations reais do repo passam limpas', () => {
    const arquivos = readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql'));
    expect(arquivos.length).toBeGreaterThan(700);
    const quebradas: string[] = [];
    for (const f of arquivos) {
      const sql = readFileSync(join(MIGRATIONS, f), 'utf8');
      for (const a of analisarDialeto(f, sql) as { rule: string; line: number; snippet: string }[]) {
        quebradas.push(`${f}:${a.line} [${a.rule}] ${a.snippet}`);
      }
    }
    expect(quebradas).toEqual([]);
  });
});
