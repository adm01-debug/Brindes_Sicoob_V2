import '@testing-library/jest-dom/vitest';
import type { ComponentProps } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ updateStatus: vi.fn() }));

vi.mock('@/services/quoteStatusTransition', () => ({
  updateQuoteStatusAtomically: mocks.updateStatus,
}));

import { ReopenExpiredQuoteButton } from '@/components/quotes/ReopenExpiredQuoteButton';

function LocationProbe() {
  const location = useLocation();
  return <span data-testid="location">{location.pathname}</span>;
}

function renderAction(props: Partial<ComponentProps<typeof ReopenExpiredQuoteButton>> = {}) {
  return render(
    <MemoryRouter initialEntries={['/orcamentos/quote-1']}>
      <Routes>
        <Route
          path="*"
          element={
            <>
              <ReopenExpiredQuoteButton quoteId="quote-1" status="expired" {...props} />
              <LocationProbe />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe('ReopenExpiredQuoteButton', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.updateStatus.mockResolvedValue({ id: 'quote-1', row_version: 3, status: 'draft' });
  });

  it('reabre atomicamente antes de navegar para o editor', async () => {
    const onReopened = vi.fn();
    renderAction({ onReopened });

    fireEvent.click(screen.getByRole('button', { name: /reabrir e editar/i }));

    await waitFor(() =>
      expect(mocks.updateStatus).toHaveBeenCalledWith(
        'quote-1',
        'draft',
        expect.stringMatching(/reaberto para revisão/i),
      ),
    );
    // `waitFor` acima confirma a chamada, que acontece antes de a promessa
    // resolver; navegar e avisar o pai só ocorrem depois dela. Sob carga (CI
    // com cobertura) a continuação do `await` chega alguns milissegundos
    // depois e a asserção síncrona lia a rota antiga. Esperar a navegação
    // cobre os dois efeitos, que correm no mesmo tick (linhas 35-37 do
    // componente).
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent('/orcamentos/quote-1/editar'),
    );
    expect(onReopened).toHaveBeenCalledTimes(1);
  });

  it('não oferece reabertura para uma versão histórica', () => {
    renderAction({ isLatestVersion: false });
    expect(screen.queryByRole('button', { name: /reabrir e editar/i })).not.toBeInTheDocument();
  });

  it('permanece na visualização quando a transição falha', async () => {
    mocks.updateStatus.mockRejectedValue(new Error('transição inválida'));
    renderAction();

    fireEvent.click(screen.getByRole('button', { name: /reabrir e editar/i }));

    await waitFor(() => expect(mocks.updateStatus).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId('location')).toHaveTextContent('/orcamentos/quote-1');
  });
});
