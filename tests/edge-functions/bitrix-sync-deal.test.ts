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
  it('cada acao de deal tem um unico case (um segundo case igual ficaria inalcancavel)', () => {
    expect(fonte.match(/case 'create_deal':/g)).toHaveLength(1);
    expect(fonte.match(/case 'update_deal':/g)).toHaveLength(1);
    expect(fonte).toContain("case 'create_deal': {");
    expect(fonte).toContain("case 'update_deal': {");
  });

  it('chama os metodos REST corretos do Bitrix24', () => {
    expect(fonte).toContain('/crm.deal.add`');
    expect(fonte).toContain('/crm.deal.update`');
  });

  it('exige titulo para criar e id para atualizar (400, nao 500)', () => {
    expect(fonte).toContain("title é obrigatório para create_deal");
    expect(fonte).toContain("id é obrigatório para update_deal");
  });

  it('traduz o payload para os campos do portal, comentario incluido', () => {
    for (const campo of ['TITLE', 'COMPANY_ID', 'OPPORTUNITY', 'CURRENCY_ID', 'STAGE_ID', 'CLOSEDATE', 'COMMENTS']) {
      expect(fonte).toContain(`${campo}`);
    }
  });

  it('recusa valor negativo e moeda fora de 3 letras antes de chamar o portal', () => {
    expect(fonte).toContain('invalidDealValues');
    expect(fonte.match(/const invalid = invalidDealValues\(\);/g)).toHaveLength(2);
    expect(fonte).toContain('value deve ser um número maior ou igual a zero');
    expect(fonte).toContain('currency deve ter 3 letras');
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
