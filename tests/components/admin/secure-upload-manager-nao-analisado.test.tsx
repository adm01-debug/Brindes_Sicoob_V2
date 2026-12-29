/** EDG-34: upload aceito sem parecer de antivírus não pode aparecer como "OK" no log. */
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const rows = vi.hoisted(() => ({ data: [] as Record<string, unknown>[] }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    functions: { invoke: vi.fn() },
    from: () => {
      // construtor encadeável: select().order().limit() em qualquer ordem
      const consulta: Record<string, unknown> = {};
      consulta.select = () => consulta;
      consulta.order = () => consulta;
      consulta.limit = async () => ({ data: rows.data, error: null });
      return consulta;
    },
  },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { SecureUploadManager } from '@/components/admin/security/SecureUploadManager';

const row = (status_code: number, scan_result: Record<string, unknown>) => ({
  id: 'log-1',
  path: 'verified/uploads/arte.png',
  bucket: 'personalization-images',
  hash: 'abc',
  status_code,
  created_at: '2026-12-26T12:00:00Z',
  scan_result,
});

describe('SecureUploadManager', () => {
  it('marca como "Não analisado" em vez de OK', async () => {
    rows.data = [row(200, { scanned: false, source: 'nenhum' })];
    render(<SecureUploadManager />);
    expect(await screen.findByText('Não analisado')).toBeInTheDocument();
    expect(screen.getByText('Último envio sem análise')).toBeInTheDocument();
    expect(screen.queryByText('OK')).not.toBeInTheDocument();
  });

  it('arquivo reprovado não aparece com zero detecções', async () => {
    rows.data = [row(403, { scanned: true, source: 'scanner', malicious: 0 })];
    const { container } = render(<SecureUploadManager />);
    await new Promise((r) => setTimeout(r, 400));
    console.log('HTML', container.innerHTML.slice(-1200));
    expect(await screen.findByText('Reprovado')).toBeInTheDocument();
    expect(screen.getByText('Bloqueado')).toBeInTheDocument();
    expect(screen.queryByText('0')).not.toBeInTheDocument();
  });
});
