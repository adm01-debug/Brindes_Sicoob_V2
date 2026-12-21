import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QuoteCrmBadge } from '@/components/quotes/QuoteCrmBadge';

describe('QuoteCrmBadge', () => {
  it('orçamento ainda não enviado ao CRM: não mostra nada', () => {
    const { container } = render(<QuoteCrmBadge quote={{ synced_to_bitrix: false, bitrix_quote_id: null }} />);
    expect(container.textContent).toBe('');
  });

  it('orçamento enviado ao CRM com referência: mostra "No CRM #id"', () => {
    render(<QuoteCrmBadge quote={{ synced_to_bitrix: true, bitrix_quote_id: '77' }} />);
    expect(screen.getByText('No CRM #77')).toBeTruthy();
    expect(screen.getByTitle('Orçamento já enviado ao CRM')).toBeTruthy();
  });

  it('orçamento marcado como enviado sem referência: mostra "No CRM"', () => {
    render(<QuoteCrmBadge quote={{ synced_to_bitrix: true, bitrix_quote_id: null }} />);
    expect(screen.getByText('No CRM')).toBeTruthy();
  });

  it('vínculo nativo em crm_deals aparece mesmo com as colunas legadas vazias', () => {
    render(<QuoteCrmBadge quote={{ synced_to_bitrix: false, bitrix_quote_id: null }} crmDealId="abcdef12-3456-7890-abcd-ef1234567890" />);
    expect(screen.getByText('No CRM #abcdef12')).toBeTruthy();
    expect(screen.getByTitle('Orçamento já enviado ao CRM')).toBeTruthy();
  });
});
