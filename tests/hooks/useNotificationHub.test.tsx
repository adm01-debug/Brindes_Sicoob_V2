import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const calls: Array<[string, unknown[]]> = [];
let resposta: { data: unknown; error: unknown };

const builder: Record<string, unknown> = {};
for (const metodo of ['select', 'order', 'upsert', 'delete', 'eq']) {
  builder[metodo] = (...args: unknown[]) => {
    calls.push([metodo, args]);
    return builder;
  };
}
builder.then = (resolve: (v: unknown) => unknown) => resolve(resposta);

const from = vi.fn((_tabela: string) => builder);
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: (t: string) => from(t) } }));

import { useNotificationChannels, useSalvarCanal } from '@/hooks/useNotificationChannels';
import {
  useNotificationTemplates,
  useRemoverModelo,
  useSalvarModelo,
  validarModelo,
  type FormularioModelo,
} from '@/hooks/useNotificationTemplates';
import { validarCanal } from '@/lib/notification-channel-catalog';

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  calls.length = 0;
  from.mockClear();
  resposta = { data: [], error: null };
});

describe('canais', () => {
  it('lê só id, name, provider_name e is_active: config nunca vai ao navegador', async () => {
    resposta = { data: [{ id: '1', name: 'email', provider_name: 'resend', is_active: true }], error: null };
    const { result } = renderHook(() => useNotificationChannels(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(from).toHaveBeenCalledWith('notification_channels');
    const select = calls.find(([m]) => m === 'select');
    expect(select?.[1]).toEqual(['id, name, provider_name, is_active']);
    expect(JSON.stringify(calls)).not.toContain('config');
    expect(result.current.data).toHaveLength(1);
  });

  it('propaga o erro de leitura', async () => {
    resposta = { data: null, error: new Error('permission denied') };
    const { result } = renderHook(() => useNotificationChannels(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
  });

  it('desligar o e-mail faz upsert por name com o provedor do catálogo', async () => {
    const { result } = renderHook(() => useSalvarCanal(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ name: 'email', ativo: false });
    });
    expect(calls).toContainEqual([
      'upsert',
      [{ name: 'email', provider_name: 'resend', is_active: false }, { onConflict: 'name' }],
    ]);
  });

  it('recusa ativar canal sem entrega implementada, sem tocar no banco', async () => {
    expect(validarCanal('whatsapp', true)).toMatch(/não tem entrega implementada/);
    expect(validarCanal('whatsapp', false)).toBeNull();
    expect(validarCanal('pombo', false)).toMatch(/desconhecido/);
    const { result } = renderHook(() => useSalvarCanal(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync({ name: 'sms', ativo: true })).rejects.toThrow(/sem entrega|não tem entrega/);
    });
    expect(from).not.toHaveBeenCalled();
  });

  it('erro do banco ao salvar vira rejeição', async () => {
    resposta = { data: null, error: new Error('check violation') };
    const { result } = renderHook(() => useSalvarCanal(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync({ name: 'push', ativo: true })).rejects.toThrow('check violation');
    });
  });
});

const FORM: FormularioModelo = {
  system: 'orcamentos',
  event_type: 'followup_sem_visualizacao',
  channel: 'app',
  title_template: 'Orçamento {{numero_orcamento}}',
  message_template: 'Cliente {{cliente}} não abriu.',
};

describe('modelos', () => {
  it('valida evento, canal, variáveis e tamanho antes de gravar', () => {
    expect(validarModelo(FORM)).toEqual([]);
    expect(validarModelo({ ...FORM, system: 'x' })).toEqual(['Evento fora do catálogo']);
    expect(validarModelo({ ...FORM, channel: 'email' })).toEqual(['Canal sem suporte para este evento']);
    expect(validarModelo({ ...FORM, title_template: 'Verba {{verba_pa}}' })).toEqual([
      'Título usa a variável desconhecida {{verba_pa}}',
    ]);
    expect(validarModelo({ ...FORM, message_template: '  ' })).toEqual(['Mensagem é obrigatório']);
    expect(validarModelo({ ...FORM, title_template: 'x'.repeat(501) })).toEqual(['Título passa de 500 caracteres']);
  });

  it('lista os modelos ordenados', async () => {
    const { result } = renderHook(() => useNotificationTemplates(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(from).toHaveBeenCalledWith('notification_templates');
    expect(calls.filter(([m]) => m === 'order')).toHaveLength(2);
  });

  it('salva por upsert na chave (system, event_type, channel) com as variáveis do evento', async () => {
    const { result } = renderHook(() => useSalvarModelo(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ ...FORM, title_template: '  Orçamento {{numero_orcamento}}  ' });
    });
    const [, [linha, opcoes]] = calls.find(([m]) => m === 'upsert')!;
    expect(opcoes).toEqual({ onConflict: 'system,event_type,channel' });
    expect(linha).toMatchObject({
      system: 'orcamentos',
      event_type: 'followup_sem_visualizacao',
      channel: 'app',
      title_template: 'Orçamento {{numero_orcamento}}',
      variables: ['numero_orcamento', 'cliente'],
    });
  });

  it('modelo inválido não chega ao banco', async () => {
    const { result } = renderHook(() => useSalvarModelo(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync({ ...FORM, message_template: '{{nada}}' })).rejects.toThrow(/desconhecida/);
    });
    expect(from).not.toHaveBeenCalled();
  });

  it('restaurar o padrão apaga a linha pelo id', async () => {
    const { result } = renderHook(() => useRemoverModelo(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync('abc');
    });
    expect(calls).toContainEqual(['delete', []]);
    expect(calls).toContainEqual(['eq', ['id', 'abc']]);
  });
});
