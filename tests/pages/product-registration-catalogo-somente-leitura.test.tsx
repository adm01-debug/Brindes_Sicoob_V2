/**
 * PLC-47 / ADM-01: `/admin/cadastros/produtos/novo` oferecia tres abas de
 * gravacao (Individual, Catalogo completo, Importacao em massa) contra um
 * catalogo somente leitura por contrato — `PERMISSIONS.products = ['select']`
 * em `supabase/functions/_shared/external-db-config.ts`, aplicado em
 * `external-db-bridge/index.ts`. O usuario preenchia o formulario inteiro, ou
 * subia uma planilha, e so descobria no 403 do fim.
 *
 * `AdminProductFormPage.tsx` (rota de edicao) ja declarava isso antes do clique;
 * a tela de NOVO tinha ficado de fora. A convencao esta escrita em
 * `src/lib/external-db/bridge.ts:95-101`.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../components/render-helpers';

const mocks = vi.hoisted(() => ({
  erro: vi.fn(),
  sucesso: vi.fn(),
  createRecord: vi.fn(),
  logAction: vi.fn(),
}));

vi.mock('sonner', () => ({
  toast: { error: mocks.erro, success: mocks.sucesso, info: vi.fn(), warning: vi.fn() },
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.createRecord.mockResolvedValue({ id: 'p1' });
});

describe('cadastro de produto — catálogo somente leitura', () => {
  it('a página declara o somente-leitura antes de qualquer clique', async () => {
    const { default: ProductRegistrationPage } = await import('@/pages/ProductRegistrationPage');
    renderWithProviders(<ProductRegistrationPage />);

    const alerta = await screen.findByTestId('catalog-read-only-alert');
    expect(alerta.textContent).toContain('Catálogo somente leitura');
    // Diz, em texto, que as abas não gravam — é isso que faltava antes do 403.
    expect(alerta.textContent).toContain('não gravam');
  }, 20000);

  it('o catálogo mestre segue declarado como somente leitura', async () => {
    const { CATALOG_MASTER_READ_ONLY, CATALOG_READ_ONLY_MESSAGE } = await import(
      '@/lib/external-db/bridge'
    );
    // Se um dia o catálogo virar gravável, este teste cai e manda revisar os
    // guardas que dependem da constante.
    expect(CATALOG_MASTER_READ_ONLY).toBe(true);
    expect(CATALOG_READ_ONLY_MESSAGE).toContain('somente leitura');
  });
});
