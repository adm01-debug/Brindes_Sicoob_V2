import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BudgetKpis } from '@/pages/sicoob/PAWalletPage';
import { readPaBudgetAmounts } from '@/lib/sicoob/paBudgetState';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null }) }));

// SIC-028: verba da competencia nao configurada nao pode aparecer como R$ 0,00,
// porque o gestor le isso como "sem saldo" quando o mes so nao foi aberto.
describe('BudgetKpis com verba nao configurada', () => {
  const amounts = readPaBudgetAmounts(null);

  it('mostra "Nao configurada" em vez de zero quando a competencia esta vazia', () => {
    render(<BudgetKpis amounts={amounts} unconfigured />);
    expect(screen.getAllByText(/Nao configurada/).length).toBeGreaterThanOrEqual(3);
    expect(screen.queryByText('R$ 0,00')).not.toBeInTheDocument();
    expect(screen.getByText(/Solicite o aumento de limite/)).toBeInTheDocument();
  });

  it('mantem os valores reais quando a verba existe', () => {
    const comVerba = readPaBudgetAmounts({ verba_total: 50000, verba_consumida: 12500 });
    render(<BudgetKpis amounts={comVerba} />);
    expect(screen.queryByText(/Nao configurada/)).not.toBeInTheDocument();
    expect(screen.getByText(/37\.500,00/)).toBeInTheDocument();
  });
});
