/**
 * EDG-10: `create_deal` e `update_deal` estavam no enum de acoes mas caiam em
 * "Unknown action" (o switch nao os tratava), e a credencial vinha so do
 * ambiente, ignorando a salva pela tela de conexoes.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const fonte = readFileSync(
  resolve(process.cwd(), 'supabase/functions/bitrix-sync/index.ts'),
  'utf8',
);

describe('bitrix-sync: acoes de deal implementadas (EDG-10)', () => {
  it('trata create_deal e update_deal no switch', () => {
    expect(fonte).toContain("case 'create_deal':");
    expect(fonte).toContain("case 'update_deal': {");
  });

  it('chama os metodos REST corretos do Bitrix24', () => {
    expect(fonte).toContain("'crm.deal.add'");
    expect(fonte).toContain("'crm.deal.update'");
    expect(fonte).toContain('/${method}');
  });

  it('exige bitrix_id para atualizar', () => {
    expect(fonte).toMatch(/action === 'update_deal' && !dealInput\.bitrix_id/);
  });

  it('traduz o payload para os campos do portal', () => {
    expect(fonte).toContain('const fields: Record<string, string> = { TITLE: input.title };');
    for (const campo of ['COMPANY_ID', 'OPPORTUNITY', 'CURRENCY_ID', 'STAGE_ID', 'CLOSEDATE']) {
      expect(fonte).toContain(`fields.${campo} = `);
    }
  });

  it('reflete o deal em bitrix_deals sem esperar o proximo sync_full', () => {
    expect(fonte).toContain("from('bitrix_deals')");
    expect(fonte).toContain("{ onConflict: 'bitrix_id' }");
  });

  it('le a credencial salva pela UI antes do ambiente', () => {
    expect(fonte).toContain("await getCredential('BITRIX24_WEBHOOK_URL'");
    expect(fonte).not.toContain("Deno.env.get('BITRIX24_WEBHOOK_URL')");
  });
});
