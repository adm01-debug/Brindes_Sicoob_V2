/** E394 — consulta de auditoria que falha não pode aparecer como histórico vazio. */
import { render, screen, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { resposta } = vi.hoisted(() => ({
  resposta: { data: [] as unknown[] | null, error: null as Error | null },
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        order: () => ({ limit: async () => resposta }),
        in: async () => ({ data: [], error: null }),
      }),
    }),
  },
}));
vi.mock('@/components/seo/PageSEO', () => ({ PageSEO: () => null }));
vi.mock('@/components/sicoob/BudgetAuditCard', () => ({ BudgetAuditCard: () => null }));
vi.mock('@/components/sicoob/SettlementAuditCard', () => ({ SettlementAuditCard: () => null }));

import GestorAuditPage from '@/pages/sicoob/GestorAuditPage';

const abrir = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <GestorAuditPage />
    </QueryClientProvider>,
  );

describe('Auditoria de gestão', () => {
  beforeEach(() => {
    cleanup();
    resposta.data = [];
    resposta.error = null;
  });

  it('com a consulta falhando mostra o erro, não "nenhum registro"', async () => {
    resposta.data = null;
    resposta.error = new Error('indisponível');
    abrir();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar a auditoria',
    );
    expect(screen.queryByText('Nenhum registro de auditoria encontrado.')).toBeNull();
  });

  it('sem registros mostra o estado vazio', async () => {
    abrir();
    expect(await screen.findByText('Nenhum registro de auditoria encontrado.')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
