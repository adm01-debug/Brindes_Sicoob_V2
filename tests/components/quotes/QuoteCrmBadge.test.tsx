import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QuoteCrmBadge } from '@/components/quotes/QuoteCrmBadge';

describe('QuoteCrmBadge', () => {
  it('orçamento ainda sem negócio no CRM: não mostra nada', () => {
    const { container } = render(<QuoteCrmBadge crmDealId={null} />);
    expect(container.textContent).toBe('');
  });

  it('negócio nativo em crm_deals: mostra "No CRM #id curto"', () => {
    render(<QuoteCrmBadge crmDealId="abcdef12-3456-7890-abcd-ef1234567890" />);
    expect(screen.getByText('No CRM #abcdef12')).toBeTruthy();
    expect(screen.getByTitle('Orçamento já enviado ao CRM')).toBeTruthy();
  });

  it('sem negócio vinculado (undefined): não mostra nada', () => {
    const { container } = render(<QuoteCrmBadge crmDealId={undefined} />);
    expect(container.textContent).toBe('');
  });
});
