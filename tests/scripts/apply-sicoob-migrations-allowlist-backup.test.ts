import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildManagementApiBatch, loadAuthorizedTargets } from '../../scripts/db/apply-sicoob-migrations.mjs';

// A 20261227000000 (#1324) ja estava na main e fora do banco: sem entrada na
// allowlist o aplicador nunca a leva e a tabela de backup do legado Bitrix
// continua sem policy, reprovando o audit de RLS. Aqui, sem banco, garantimos
// que ela entra na ordem certa, com o hash do arquivo e dentro do lote.
const VERSAO = '20261227000000';
const ARQUIVO = join(process.cwd(), 'supabase/migrations/20261227000000_rls_backup_quotes_bitrix_legado.sql');
const TABELA = 'public._backup_quotes_bitrix_legado_20261221';

describe('allowlist do aplicador: migration de RLS do backup Bitrix', () => {
  const targets = loadAuthorizedTargets();
  const alvo = targets.find((target) => target.version === VERSAO);

  it('a versao autorizada existe e carrega o hash do arquivo da main', () => {
    expect(alvo).toBeDefined();
    expect(alvo?.name).toBe('rls_backup_quotes_bitrix_legado');
    const local = readFileSync(ARQUIVO, 'utf8').replace(/^\uFEFF/, '');
    expect(alvo?.sha256).toBe(createHash('sha256').update(local, 'utf8').digest('hex'));
  });

  it('entra na ordem cronologica entre as vizinhas de dezembro', () => {
    const versoes = targets.map((target) => target.version);
    const posicao = versoes.indexOf(VERSAO);
    expect(posicao).toBeGreaterThan(-1);
    expect(Math.max(...versoes.slice(0, posicao).filter((v) => v < '20261228000000').map(Number))).toBeLessThan(Number(VERSAO));
    expect(Number(versoes[posicao + 1])).toBeGreaterThan(Number(VERSAO));
    expect(versoes[posicao - 1]).toBe('20261226005800');
    expect(versoes[posicao + 1]).toBe('20261227120000');
  });

  it('o lote do aplicador carrega a policy de negacao da tabela', () => {
    const lote = buildManagementApiBatch(targets, new Map());
    expect(lote).toContain(`CREATE POLICY deny_non_service_role ON ${TABELA}`);
    expect(lote).toContain('AS RESTRICTIVE FOR ALL TO PUBLIC USING (false)');
    expect(lote).toContain(VERSAO);
  });
});