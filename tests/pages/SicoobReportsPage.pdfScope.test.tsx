import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { jsPDF as JsPdf } from 'jspdf';
import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ autoTable: vi.fn(), docs: [] as unknown[] }));
const campaignName = `Campanha ${'de fim de ano das cooperativas '.repeat(6)}FIM`;

vi.mock('jspdf', async (importOriginal) => {
  const actual = await importOriginal<typeof import('jspdf')>();
  return {
    jsPDF: vi.fn(function () {
      const doc = new actual.jsPDF();
      vi.spyOn(doc, 'text');
      vi.spyOn(doc, 'save').mockImplementation(() => doc);
      mocks.docs.push(doc);
      return doc;
    }),
  };
});
vi.mock('jspdf-autotable', () => ({ default: mocks.autoTable }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { cooperativa_id: '00000000-0000-0000-0000-000000000000' } }),
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
vi.mock('@/components/sicoob/ReportFilters', () => ({
  useReportCampaigns: () => ({ data: [{ id: 'c1', nome: campaignName }] }),
  CampaignFilter: ({ onChange }: { onChange: (value: string) => void }) => (
    <button onClick={() => onChange('c1')}>escolher campanha</button>
  ),
  StatusBreakdown: () => null,
}));
vi.mock('@/lib/sicoob/ordersReport', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/sicoob/ordersReport')>()),
  fetchAllOrdersInRange: async () => [
    {
      id: 'o1',
      campaign_id: 'c1',
      status: 'confirmed',
      total_amount: 10,
      created_at: '2026-12-10T12:00:00Z',
    },
  ],
}));

import SicoobReportsPage from '@/pages/sicoob/reports/SicoobReportsPage';

describe('PDF do relatório Sicoob', () => {
  it('quebra o escopo com nome de campanha longo sem sobrepor a tabela', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <SicoobReportsPage />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByText('escolher campanha'));
    await screen.findAllByText(/R\$\s10,00/);
    fireEvent.click(screen.getByRole('button', { name: /exportar/i }));
    fireEvent.click(await screen.findByRole('button', { name: 'PDF' }));
    await waitFor(() => expect(mocks.autoTable).toHaveBeenCalled());

    const doc = mocks.docs[0] as JsPdf;
    const [text, , y] = vi
      .mocked(doc.text)
      .mock.calls.find(([value]) => String(value).startsWith('Escopo:'))!;
    const lines = ([] as string[]).concat(text);
    doc.setFontSize(10);
    const maxWidth = doc.internal.pageSize.getWidth() - 28;

    expect(lines.join(' ')).toContain('FIM');
    for (const line of lines) expect(doc.getTextWidth(line)).toBeLessThanOrEqual(maxWidth);
    const lineHeight = doc.getLineHeight() / doc.internal.scaleFactor;
    const lastBaseline = Number(y) + (lines.length - 1) * lineHeight;
    expect(mocks.autoTable.mock.lastCall?.[1].startY).toBeGreaterThan(lastBaseline + 2);
  });
});
