/**
 * CredentialsChangedBanner — detecção de mudança sem canal de tempo real.
 *
 * O aviso precisa continuar funcionando sem assinar `postgres_changes` em
 * `public.integration_credentials`: a tabela viaja no canal com a linha
 * completa, o que entregaria `secret_value` em texto puro ao navegador.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import { CredentialsChangedBanner } from '@/components/admin/connections/CredentialsChangedBanner';

type Secret = { name: string; updated_at?: string | null };

const list = vi.fn<(names?: string[]) => Promise<Secret[]>>();
const refreshCache = vi.fn();

vi.mock('@/hooks/useSecretsManager', () => ({
  useSecretsManager: () => ({ list, refreshCache }),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() },
}));

const fonte = readFileSync(
  resolve(process.cwd(), 'src/components/admin/connections/CredentialsChangedBanner.tsx'),
  'utf8',
);

/** Deixa o efeito de montagem resolver a primeira listagem (a baseline). */
async function montar() {
  render(<CredentialsChangedBanner />);
  await act(async () => {
    await Promise.resolve();
  });
}

/** Dispara o ciclo de revalidação (60s) e espera as promises. */
async function passarUmCiclo() {
  await act(async () => {
    vi.advanceTimersByTime(60_000);
    await Promise.resolve();
    await Promise.resolve();
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  list.mockReset();
  refreshCache.mockReset();
  refreshCache.mockResolvedValue({ ok: true });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('CredentialsChangedBanner', () => {
  it('não assina a tabela de credenciais no tempo real', () => {
    // A palavra aparece no comentário que proíbe o uso; o que não pode existir
    // é a chamada e o import do client.
    expect(fonte).not.toMatch(/\.on\(\s*['"]postgres_changes/);
    expect(fonte).not.toContain("table: 'integration_credentials'");
    expect(fonte).not.toContain('supabase.channel');
    expect(fonte).not.toContain("from '@/integrations/supabase/client'");
  });

  it('fica invisível quando nada mudou desde a primeira listagem', async () => {
    list.mockResolvedValue([{ name: 'BITRIX_TOKEN', updated_at: '2026-12-01T10:00:00Z' }]);
    await montar();
    await passarUmCiclo();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('avisa "alterada" quando o updated_at de uma credencial avança', async () => {
    list
      .mockResolvedValueOnce([{ name: 'BITRIX_TOKEN', updated_at: '2026-12-01T10:00:00Z' }])
      .mockResolvedValue([{ name: 'BITRIX_TOKEN', updated_at: '2026-12-01T11:00:00Z' }]);
    await montar();
    await passarUmCiclo();
    expect(screen.getByRole('status').textContent).toContain('Credenciais alteradas no banco');
    expect(screen.getByRole('status').textContent).toContain('"BITRIX_TOKEN" alterada');
  });

  it('avisa "criada" quando aparece uma credencial nova', async () => {
    list
      .mockResolvedValueOnce([{ name: 'BITRIX_TOKEN', updated_at: '2026-12-01T10:00:00Z' }])
      .mockResolvedValue([
        { name: 'BITRIX_TOKEN', updated_at: '2026-12-01T10:00:00Z' },
        { name: 'RESEND_API_KEY', updated_at: '2026-12-01T11:00:00Z' },
      ]);
    await montar();
    await passarUmCiclo();
    expect(screen.getByRole('status').textContent).toContain('"RESEND_API_KEY" criada');
  });

  it('avisa "removida" quando uma credencial deixa a lista', async () => {
    list
      .mockResolvedValueOnce([
        { name: 'BITRIX_TOKEN', updated_at: '2026-12-01T10:00:00Z' },
        { name: 'RESEND_API_KEY', updated_at: '2026-12-01T10:00:00Z' },
      ])
      .mockResolvedValue([{ name: 'BITRIX_TOKEN', updated_at: '2026-12-01T10:00:00Z' }]);
    await montar();
    await passarUmCiclo();
    expect(screen.getByRole('status').textContent).toContain('"RESEND_API_KEY" removida');
  });

  it('listagem vazia depois de uma com itens é erro, não exclusão', async () => {
    list
      .mockResolvedValueOnce([{ name: 'BITRIX_TOKEN', updated_at: '2026-12-01T10:00:00Z' }])
      .mockResolvedValue([]);
    await montar();
    await passarUmCiclo();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('"Atualizar agora" invalida o cache, relê a lista e esconde o aviso', async () => {
    list
      .mockResolvedValueOnce([{ name: 'BITRIX_TOKEN', updated_at: '2026-12-01T10:00:00Z' }])
      .mockResolvedValue([{ name: 'BITRIX_TOKEN', updated_at: '2026-12-01T11:00:00Z' }]);
    await montar();
    await passarUmCiclo();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Recarregar status e cards agora/i }));
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(refreshCache).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('status')).toBeNull();
  });
});
