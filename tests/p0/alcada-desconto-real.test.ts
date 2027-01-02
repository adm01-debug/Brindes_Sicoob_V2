/**
 * EXT-AUD10-01 (P0) — alçada de desconto furada.
 *
 * O trigger `validate_quote_real_discount()` ignorava `discount_amount` e não
 * aplicava teto a vendedor sem linha em `seller_discount_limits`, embora a tela
 * anuncie o padrão de 5%. A migration 20261207290000 fecha os dois furos.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// A migration foi superada e vive hoje no arquivo de curadoria (DB-03); o
// teste continua lendo o corpo dela porque a regra de negócio segue valendo.
const migration = readFileSync(
  'supabase/migrations_archive/2026-12/20261207290000_extaud1001_alcada_de_desconto_com_reais_e_padrao.sql',
  'utf8',
);

describe('alçada de desconto (EXT-AUD10-01)', () => {
  it('considera o desconto em reais, não só o percentual', () => {
    expect(migration).toContain('COALESCE(NEW.discount_amount, 0)');
    expect(migration).toContain('v_final := v_presented - v_discount');
  });

  it('aplica o padrão global de 5% ao vendedor sem linha própria', () => {
    expect(migration).toContain('c_default_limit constant numeric := 5');
    expect(migration).toContain('v_max_allowed := COALESCE(v_max_allowed, c_default_limit)');
    expect(migration).not.toContain('IF v_max_allowed IS NOT NULL AND v_real_pct > v_max_allowed');
  });

  it('mantém a aprovação vigente como escape e o rascunho livre', () => {
    expect(migration).toContain('dar.approved_quote_row_version = OLD.row_version');
    expect(migration).toContain("NEW.status IN ('pending', 'sent', 'approved')");
  });
});

// E650 (passo 10): a regra do desconto em reais do gatilho vigente da E404 não muda.
const vigenteE404 = readFileSync(
  'supabase/migrations/20270101090000_e404_consolida_validacoes_orcamento.sql',
  'utf8',
);

describe('alçada de desconto em reais no gatilho vigente (E404, E650)', () => {
  it('aplica a alçada ao desconto_amount em reais com a mesma régua do percentual', () => {
    expect(vigenteE404).toContain('v_discount := GREATEST(');
    expect(vigenteE404).toContain('COALESCE(NEW.discount_amount, 0)');
    expect(vigenteE404).toContain('v_final := v_presented - v_discount');
    expect(vigenteE404).toContain('v_max_allowed := COALESCE(v_max_allowed, c_default_limit)');
    expect(vigenteE404).toMatch(/NEW\.status IN \([^)]*'pending_singular_approval'[^)]*'approved_singular'[^)]*'converted'/);
  });
});