import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/components/ui/tooltip';

vi.mock('@/lib/telemetry/structuredLogger', () => ({
  createClientLogger: () => ({ info: vi.fn(), error: vi.fn() }),
}));

import { QuoteAutoSave } from '@/components/quotes/QuoteAutoSave';

const props = { quoteId: 'orc-1', scopeId: 'usuario-1', onRestore: vi.fn() };

function ui(extra: { onServerSaved?: boolean; data: unknown }) {
  return (
    <TooltipProvider>
      <QuoteAutoSave {...props} enabled data={extra.data} onServerSaved={extra.onServerSaved} />
    </TooltipProvider>
  );
}

/**
 * O rótulo curto fica escondido no mobile; a dica traz o texto completo ao
 * passar o mouse. O relógio volta a ser real aqui porque o tooltip espera um
 * atraso próprio, e avançar o relógio falso trava o `userEvent`.
 */
async function rotulo(texto: string | RegExp) {
  vi.useRealTimers();
  const gatilho = Array.from(document.querySelectorAll('[data-state]')).find((el) => el.textContent);
  await userEvent.hover(gatilho as Element);
  const encontrado = await screen.findByText(texto);
  vi.useFakeTimers();
  return Boolean(encontrado);
}

async function esperarGravacao() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(2_000);
  });
}

describe('QuoteAutoSave distingue onde a edicao foi guardada', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('nao diz "Salvo" quando a edicao so foi guardada no navegador', async () => {
    const { rerender } = render(ui({ data: { items: 1 } }));
    rerender(ui({ data: { items: 2 } }));
    await esperarGravacao();

    expect(await rotulo(/Salvo neste dispositivo — não está no servidor/)).toBe(true);
  });

  it('avisa "Nao salvo" quando a copia local e recusada', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    const { rerender } = render(ui({ data: { items: 1 } }));
    rerender(ui({ data: { items: 3 } }));
    await esperarGravacao();
    vi.mocked(Storage.prototype.setItem).mockRestore();

    expect(await rotulo(/Erro ao salvar neste dispositivo/)).toBe(true);
    expect(screen.getByText('Não salvo')).toBeTruthy();
  });

  it('com o servidor confirmado, a copia local nao pede salvamento', async () => {
    const { rerender } = render(ui({ data: { items: 1 }, onServerSaved: true }));
    rerender(ui({ data: { items: 2 }, onServerSaved: true }));
    await esperarGravacao();

    expect(await rotulo(/Salvo neste dispositivo/)).toBe(true);
    expect(screen.queryByText(/não está no servidor/)).toBeNull();
    expect(screen.queryByText('Não salvo')).toBeNull();
  });

  it('em repouso com o servidor confirmado, nao anuncia "Salvo neste dispositivo"', async () => {
    // Sem edicao pendente o indicador fica em repouso: basta a dica existir e
    // nao chamar a copia local de "salvo".
    render(ui({ data: { items: 1 }, onServerSaved: true }));

    expect(screen.queryByText(/Salvo neste dispositivo/)).toBeNull();
    expect(screen.queryByText('Não salvo')).toBeNull();
    expect(screen.queryByText(/não está no servidor/)).toBeNull();
  });

  it('nomeia o conflito de outra aba em vez de "Erro ao salvar"', async () => {
    const { rerender } = render(ui({ data: { items: 1 } }));
    await act(async () => {
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: 'autosave_quote:usuario-1:orc-1',
          newValue: JSON.stringify({
            version: 1,
            savedAt: new Date().toISOString(),
            data: { items: 99 },
          }),
          storageArea: localStorage,
        }),
      );
    });
    rerender(ui({ data: { items: 2 } }));
    await esperarGravacao();

    expect(screen.queryByText(/Erro ao salvar/)).toBeNull();
    expect(screen.queryByText(/não está no servidor/)).toBeNull();
    expect(screen.getByText('Não salvo')).toBeTruthy();
  });
});