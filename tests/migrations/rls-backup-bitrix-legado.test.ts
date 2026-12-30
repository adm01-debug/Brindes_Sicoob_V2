import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Catraca de CI para a tabela de backup da PLC-43.
 *
 * O workflow "Enterprise Compliance & Audit Reporting" reprovava a main porque
 * public._backup_quotes_bitrix_legado_20261221 tinha RLS habilitado e nenhuma
 * policy: audit_empty_rls_policies() exige ao menos uma policy explicita por
 * tabela publica. Aqui, sem banco, garantimos que a ultima migration que toca
 * a tabela continua criando a policy de negacao, para que uma migration futura
 * nao a remova em silencio.
 */

const MIGRATIONS = join(process.cwd(), 'supabase/migrations');
const TABELA = 'public._backup_quotes_bitrix_legado_20261221';
const POLICY = `CREATE POLICY deny_non_service_role ON ${TABELA}`;

function migrationsQueTocamATabela(): { arquivo: string; sql: string }[] {
  return readdirSync(MIGRATIONS)
    .filter((nome) => nome.endsWith('.sql'))
    .sort()
    .map((arquivo) => ({ arquivo, sql: readFileSync(join(MIGRATIONS, arquivo), 'utf8') }))
    .filter(({ sql }) => sql.includes(TABELA.split('.')[1] ?? ''));
}

describe('RLS da tabela de backup do legado Bitrix (PLC-43)', () => {
  const arquivos = migrationsQueTocamATabela();

  it('ha uma migration posterior que cria a policy de negacao', () => {
    const ultima = arquivos.at(-1);
    expect(ultima).toBeDefined();
    expect(ultima?.sql).toContain(POLICY);
    expect(ultima?.sql).toContain('AS RESTRICTIVE FOR ALL TO PUBLIC USING (false)');
  });

  it('nao apaga a policy em nenhuma migration (o DROP IF EXISTS de ida e volta pode)', () => {
    // DROP POLICY IF EXISTS antes do CREATE e idempotencia; o que nao pode
    // aparecer e o DROP sem IF EXISTS, que apaga a protecao e nao a recria.
    for (const { arquivo, sql } of arquivos) {
      expect(sql, `${arquivo} remove a policy de negacao sem recriar`).not.toMatch(
        new RegExp(`DROP\\s+POLICY\\s+(?!IF\\s+EXISTS)[^;]*ON\\s+${TABELA.replace(/\./g, '\\.')}\\s*;`, 'i'),
      );
    }
  });
});
