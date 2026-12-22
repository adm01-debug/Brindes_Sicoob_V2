import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QuoteCrmBadge } from '@/components/quotes/QuoteCrmBadge';

describe('QuoteCrmBadge', () => {
  it('orçamento sem negócio no CRM: não mostra nada', () => {
    const { container } = render(<QuoteCrmBadge crmDealId={null} />);
    expect(container.textContent).toBe('');
  });

  it('orçamento com negócio nativo em crm_deals: mostra "No CRM #id"', () => {
    render(<QuoteCrmBadge crmDealId="abcdef12-3456-7890-abcd-ef1234567890" />);
    expect(screen.getByText('No CRM #abcdef12')).toBeTruthy();
    expect(screen.getByTitle('Orçamento já enviado ao CRM')).toBeTruthy();
  });

  it('id ausente (undefined) também não renderiza', () => {
    const { container } = render(<QuoteCrmBadge />);
    expect(container.textContent).toBe('');
  });
});
