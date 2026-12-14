import { describe, expect, it } from 'vitest';
import { buildInsertPayload, buildUpdatePayload } from '@/hooks/quotes/quoteHelpers';

const totals = { subtotal: 100, discountAmount: 0, total: 100, totalCost: 70 };

describe('campanha institucional no orçamento (PLB-13/SIC-031)', () => {
  it('grava a campanha ao criar o orçamento', () => {
    const payload = buildInsertPayload(
      { client_name: 'Cooperativa X', campaign_id: 'campanha-1' },
      'usuario-1',
      null,
      totals,
    );
    expect(payload.campaign_id).toBe('campanha-1');
  });

  it('cria orçamento sem campanha quando o campo fica vazio', () => {
    const payload = buildInsertPayload({ client_name: 'Cooperativa X', campaign_id: '' }, 'usuario-1', null, totals);
    expect(payload.campaign_id).toBeNull();
  });

  it('desvincula a campanha quando o editor envia vazio', () => {
    expect(buildUpdatePayload({ campaign_id: '' }, totals).campaign_id).toBeNull();
  });

  it('preserva a campanha quando o chamador não a conhece', () => {
    expect(buildUpdatePayload({}, totals)).not.toHaveProperty('campaign_id');
  });
});
