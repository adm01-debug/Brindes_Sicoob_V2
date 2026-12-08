/**
 * DOC-30 -- auditoria manual pela UI.
 * --------------------------------------------------------------
 * A tela OwnershipAuditAdminPage chama a edge `ownership-audit` com o JWT
 * do admin. Se a edge voltar a aceitar SO o segredo interno, o botao
 * "Executar auditoria agora" falha em 401 e a tela fica vazia para sempre.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const origem = readFileSync(
  resolve(__dirname, '../../supabase/functions/ownership-audit/index.ts'),
  'utf8',
).replace(/\r\n/g, '\n');

describe('ownership-audit (DOC-30)', () => {
  it('aceita JWT de dev quando o segredo interno nao veio', () => {
    expect(origem).toMatch(/requireInternalService\(req\)/);
    expect(origem).toContain('authorize(req, { requireRole: "dev"');
  });

  it('nega quando nem segredo interno nem JWT valido foram apresentados', () => {
    expect(origem).toContain('if (!autorizado.ok) return autorizado.response');
  });

  it('a tela envia o JWT do usuario logado', () => {
    const tela = readFileSync(
      resolve(__dirname, '../../src/pages/admin/OwnershipAuditAdminPage.tsx'),
      'utf8',
    );
    expect(tela).toContain("supabase.functions.invoke('ownership-audit'");
  });
});
