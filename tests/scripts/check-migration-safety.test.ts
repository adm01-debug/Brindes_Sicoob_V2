import { describe, it, expect } from 'vitest';
import { analisarMigration } from '../../scripts/check-migration-safety.mjs';

const ids = (sql: string) => analisarMigration('x.sql', sql).map((v) => v.rule);

describe('QA-41 — lint de segurança de migrations', () => {
  it('pega DROP TABLE sem ADR', () => {
    expect(ids('DROP TABLE public.coisas;')).toContain('drop-sem-adr');
  });

  it('libera DROP quando o arquivo cita a ADR', () => {
    expect(ids('-- ADR: docs/adr/0007-morte-de-coisas.md\nDROP TABLE public.coisas;')).not.toContain('drop-sem-adr');
  });

  it('pega TRUNCATE e DROP COLUMN', () => {
    expect(ids('TRUNCATE public.pedidos;')).toContain('drop-sem-adr');
    expect(ids('ALTER TABLE public.pedidos DROP COLUMN obs;')).toContain('drop-sem-adr');
  });

  it('pega CREATE INDEX sem CONCURRENTLY em tabela que já existe', () => {
    expect(ids('CREATE INDEX idx_x ON public.pedidos (status);')).toContain('index-sem-concurrently');
  });

  it('aceita CREATE INDEX CONCURRENTLY', () => {
    expect(ids('CREATE INDEX CONCURRENTLY idx_x ON public.pedidos (status);')).not.toContain('index-sem-concurrently');
  });

  it('aceita índice comum em tabela criada no próprio arquivo', () => {
    const sql = 'CREATE TABLE public.nova (id int);\nCREATE INDEX idx_nova ON public.nova (id);';
    expect(ids(sql)).not.toContain('index-sem-concurrently');
  });

  it('pega SECURITY DEFINER sem SET search_path', () => {
    const sql = 'CREATE OR REPLACE FUNCTION public.f() RETURNS void LANGUAGE sql SECURITY DEFINER AS $$ SELECT 1; $$;';
    expect(ids(sql)).toContain('security-definer-sem-search-path');
  });

  it('aceita SECURITY DEFINER com SET search_path', () => {
    const sql = "CREATE FUNCTION public.f() RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$ SELECT 1; $$;";
    expect(ids(sql)).not.toContain('security-definer-sem-search-path');
  });

  it('pega ALTER COLUMN TYPE sem USING em tabela existente', () => {
    expect(ids('ALTER TABLE public.pedidos ALTER COLUMN valor TYPE numeric(10,2);')).toContain('alter-column-type');
  });

  it('aceita ALTER COLUMN TYPE com USING', () => {
    expect(ids("ALTER TABLE public.pedidos ALTER COLUMN valor TYPE numeric(10,2) USING valor::numeric;")).not.toContain('alter-column-type');
  });

  it('respeita a allowlist por linha', () => {
    expect(ids('-- migration-safety-allow: tabela vazia em homolog\nTRUNCATE public.pedidos;')).not.toContain('drop-sem-adr');
  });

  it('ignora o que está dentro de comentário', () => {
    expect(ids('-- DROP TABLE public.coisas; (registro histórico)')).toHaveLength(0);
  });

  describe('DOC-45 — ADR 0009, expand & contract', () => {
    it('pega RENAME COLUMN em tabela que já existe', () => {
      expect(ids('ALTER TABLE public.quotes RENAME COLUMN total TO total_final;')).toContain('rename-sem-expand');
    });

    it('pega RENAME TO (renomear a própria tabela)', () => {
      expect(ids('ALTER TABLE public.quotes RENAME TO quotes_old;')).toContain('rename-sem-expand');
    });

    it('não acusa RENAME em tabela criada no mesmo arquivo', () => {
      const sql = 'CREATE TABLE public.nova (a int);\nALTER TABLE public.nova RENAME COLUMN a TO b;';
      expect(ids(sql)).not.toContain('rename-sem-expand');
    });

    it('não confunde a coluna "rename" de outro comando com RENAME', () => {
      // `select rename from ...` e um comentário com a palavra não são DDL
      expect(ids('-- vamos fazer RENAME depois\nSELECT rename FROM public.nova;')).not.toContain('rename-sem-expand');
    });

    it('respeita a allowlist por linha', () => {
      const sql = 'ALTER TABLE public.quotes -- migration-safety-allow: tabela sem leitor\n  RENAME COLUMN total TO total_final;';
      expect(ids(sql)).not.toContain('rename-sem-expand');
    });
  });
});
