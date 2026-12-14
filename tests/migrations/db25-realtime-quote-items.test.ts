import { readFileSync } from 'node:fs';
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

const PUBLICACAO = ler('20261213050000_db25_quote_items_no_realtime.sql');
const HARDENING = ler('20261213060000_db25_hardening_realtime_mede_exposicao.sql');

describe('DB-25 — publicação de quote_items no Realtime', () => {
  it('adiciona quote_items à publicação seletiva', () => {
    expect(PUBLICACAO).toMatch(/ALTER PUBLICATION supabase_realtime ADD TABLE public\.%I/);
    expect(PUBLICACAO).toMatch(/ARRAY\['quote_items'\]/);
  });

  it('exige publicação seletiva existente', () => {
    expect(PUBLICACAO).toMatch(/pg_publication[\s\S]*puballtables/);
    expect(PUBLICACAO).toMatch(/RAISE EXCEPTION 'A publicação seletiva/);
  });

  it('recusa tabela sem RLS', () => {
    expect(PUBLICACAO).toMatch(/c\.relrowsecurity/);
    expect(PUBLICACAO).toMatch(/tabela ausente ou sem RLS/);
  });

  it('recusa tabela sem policy SELECT aplicável a authenticated', () => {
    expect(PUBLICACAO).toMatch(/pg_policy/);
    expect(PUBLICACAO).toMatch(/p\.polcmd IN \('r', '\*'\)/);
    expect(PUBLICACAO).toMatch(/p\.polroles && ARRAY\[/);
    expect(PUBLICACAO).toMatch(/'authenticated'::regrole::oid/);
  });

  it('é idempotente: só adiciona se ainda não estiver publicada', () => {
    expect(PUBLICACAO).toMatch(/NOT EXISTS \([\s\S]{0,400}pg_publication_tables/);
  });

  it('nunca publica tabela com segredo', () => {
    expect(PUBLICACAO).not.toMatch(/ADD TABLE public\.integration_credentials/i);
    expect(PUBLICACAO).not.toMatch(/ADD TABLE public\.(external_db_credentials|secrets)\b/i);
  });

  it('não altera dado nem estrutura de tabela', () => {
    expect(PUBLICACAO).not.toMatch(/\b(INSERT|UPDATE|DELETE|TRUNCATE|DROP)\b/i);
    expect(PUBLICACAO).not.toMatch(/ALTER TABLE/i);
  });

  it('não usa transação explícita (o runner controla a transação)', () => {
    for (const sql of [PUBLICACAO, HARDENING]) {
      const codigo = semComentarios(sql);
      // Bloco plpgsql (`DO ... END;`) e legitimo; transacao explicita nao.
      expect(codigo).not.toMatch(/^\s*(BEGIN|COMMIT|ROLLBACK)\s*;\s*$/im);
      expect(codigo).not.toMatch(/CONCURRENTLY/i);
    }
  });
});

describe('DB-25 — indicador de hardening mede exposição real', () => {
  it('redefine o status e o snapshot', () => {
    expect(HARDENING).toMatch(/CREATE OR REPLACE FUNCTION public\.check_hardening_status\(\)/);
    expect(HARDENING).toMatch(/CREATE OR REPLACE FUNCTION public\.snapshot_hardening_status\(\)/);
  });

  it('falha por tabela publicada sem RLS ou sem policy de leitura', () => {
    expect(HARDENING).toMatch(/NOT c\.relrowsecurity/);
    expect(HARDENING).toMatch(/pg_policy pol/);
    expect(HARDENING).toMatch(/rolname IN \('authenticated','service_role'\)/);
  });

  it('não conta tabela sensível publicada de propósito como incidente', () => {
    const codigo = semComentarios(HARDENING);
    expect(codigo).not.toMatch(/discount_approval_requests/);
    expect(codigo).not.toMatch(/kit_comments/);
    expect(codigo).not.toMatch(/kit_variants/);
  });

  it('mantém as duas funções admin-only', () => {
    expect(HARDENING).toMatch(/IF NOT _is_admin THEN/);
  });
});
