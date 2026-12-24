/**
 * RLS e contrato da base local de produtos (importação em massa, decisão do dono 24/12/2026).
 *
 * Contrato da migration `20261224190000_cria_tabela_local_products.sql`:
 *  - `public.local_products` com `sku` único e obrigatório (upsert onConflict 'sku');
 *  - colunas no contrato do catálogo (`sale_price`, `is_active`, `primary_image_url`,
 *    `price_updated_at`), ids do catálogo externo como texto, sem FK;
 *  - RLS ligada, anon e PUBLIC sem nada, uma policy por comando, todas por
 *    `is_supervisor_or_above`, o mesmo papel do AdminRoute de /admin/cadastros;
 *  - está na allowlist de aplicação com o sha256 exato do arquivo.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const ARQUIVO = 'supabase/migrations/20261224190000_cria_tabela_local_products.sql';
const BRUTO = readFileSync(ARQUIVO);
const SQL = BRUTO.toString('utf8').replace(/^--.*$/gm, '');
const POLICIES = SQL.match(/CREATE POLICY[\s\S]*?;/g) ?? [];

describe('local_products: tabela', () => {
  it('sku único e obrigatório, nome e preço validados', () => {
    expect(SQL).toMatch(/sku text NOT NULL CHECK \(length\(btrim\(sku\)\) BETWEEN 1 AND 50\)/);
    expect(SQL).toMatch(/CONSTRAINT local_products_sku_key UNIQUE \(sku\)/);
    expect(SQL).toMatch(/name text NOT NULL CHECK \(length\(btrim\(name\)\) BETWEEN 1 AND 300\)/);
    expect(SQL).toMatch(/sale_price numeric NOT NULL DEFAULT 0 CHECK \(sale_price >= 0\)/);
  });

  it('usa os nomes de coluna do contrato do catálogo', () => {
    for (const coluna of ['is_active boolean', 'primary_image_url text', 'price_updated_at timestamptz']) {
      expect(SQL).toContain(coluna);
    }
    expect(SQL).not.toMatch(/\bactive boolean/);
    expect(SQL).not.toMatch(/\bbase_price\b/);
  });

  it('ids do catálogo externo são texto, sem chave estrangeira', () => {
    expect(SQL).toMatch(/supplier_id text,/);
    expect(SQL).toMatch(/category_id text,/);
    expect(SQL).not.toMatch(/REFERENCES/);
  });

  it('updated_at e price_updated_at mantidos por trigger com search_path fixo', () => {
    expect(SQL).toMatch(/SET search_path = pg_catalog, public/);
    expect(SQL).toMatch(/IF NEW\.sale_price IS DISTINCT FROM OLD\.sale_price THEN/);
    // A policy de UPDATE não amarra created_by: o trigger preserva a autoria.
    expect(SQL).toMatch(/NEW\.created_by := OLD\.created_by;/);
    expect(SQL).toMatch(/BEFORE UPDATE ON public\.local_products/);
    expect(SQL).toMatch(/REVOKE ALL ON FUNCTION public\.set_local_products_updated_at\(\) FROM PUBLIC, anon, authenticated/);
  });

  it('não reaproveita o nome products do catálogo mestre', () => {
    expect(SQL).not.toMatch(/public\.products\b/);
  });
});

describe('local_products: RLS e grants', () => {
  it('RLS ligada e grants mínimos (anon e PUBLIC sem nada)', () => {
    expect(SQL).toMatch(/ALTER TABLE public\.local_products ENABLE ROW LEVEL SECURITY/);
    expect(SQL).toMatch(/REVOKE ALL ON TABLE public\.local_products FROM PUBLIC/);
    expect(SQL).toMatch(/REVOKE ALL ON TABLE public\.local_products FROM anon/);
    expect(SQL).toMatch(/REVOKE ALL ON TABLE public\.local_products FROM authenticated/);
    expect(SQL).toMatch(/GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public\.local_products TO authenticated/);
    expect(SQL).not.toMatch(/TO anon/);
  });

  it('uma policy por comando, todas para authenticated e por is_supervisor_or_above', () => {
    expect(POLICIES).toHaveLength(4);
    for (const cmd of ['SELECT', 'INSERT', 'UPDATE', 'DELETE']) {
      const doComando = POLICIES.filter((p) => new RegExp(`FOR ${cmd} TO authenticated`).test(p));
      expect(doComando).toHaveLength(1);
      expect(doComando[0]).toMatch(/public\.is_supervisor_or_above\(\(SELECT auth\.uid\(\)\)\)/);
    }
  });

  it('inserção exige autoria igual ao próprio usuário', () => {
    const insert = POLICIES.find((p) => p.includes('FOR INSERT'));
    expect(insert).toMatch(/AND created_by = \(SELECT auth\.uid\(\)\)/);
  });

  it('nunca usa auth.uid() cru, has_role de admin nem USING (true)', () => {
    const semUidEmbrulhado = POLICIES.join('\n').replace(/\(SELECT auth\.uid\(\)\)/g, '');
    expect(semUidEmbrulhado).not.toMatch(/auth\.(uid|role|jwt)\(\)/);
    expect(SQL).not.toMatch(/has_role\(/);
    expect(SQL).not.toMatch(/USING\s*\(\s*true\s*\)/i);
  });

  it('sem BEGIN/COMMIT nem CONCURRENTLY (o aplicador recusa)', () => {
    expect(SQL).not.toMatch(/^\s*(BEGIN|COMMIT)\s*;/im);
    expect(SQL).not.toMatch(/CONCURRENTLY/);
  });
});

describe('local_products: aplicação', () => {
  it('está na allowlist de aplicação com o sha256 do arquivo', () => {
    const aplicador = readFileSync('scripts/db/apply-sicoob-migrations.mjs', 'utf8');
    const sha = createHash('sha256').update(BRUTO).digest('hex');
    expect(aplicador).toContain(ARQUIVO);
    expect(aplicador).toContain(sha);
  });
});
