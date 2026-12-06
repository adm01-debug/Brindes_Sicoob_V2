import { beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.fn();
const from = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpc(...args),
    from: (tabela: string) => from(tabela),
  },
}));

const { registrarAcessoOrcamento, buscarAcessosOrcamento } =
  await import('@/hooks/useQuoteAccessLog');

function builderAuditoria(resposta: { data: unknown; error: unknown }) {
  const chamadas: Record<string, unknown[]> = {};
  const builder = {
    select: (colunas: string) => {
      chamadas.select = [colunas];
      return builder;
    },
    eq: (coluna: string, valor: unknown) => {
      chamadas.eq = [coluna, valor];
      return builder;
    },
    order: (coluna: string, opcoes: unknown) => {
      chamadas.order = [coluna, opcoes];
      return builder;
    },
    limit: () => Promise.resolve(resposta),
    in: (coluna: string, valores: unknown) => {
      chamadas.in = [coluna, valores];
      return Promise.resolve(resposta);
    },
  };
  return { builder, chamadas };
}

describe('trilha de acessos do orçamento', () => {
  beforeEach(() => {
    rpc.mockReset();
    from.mockReset();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  it('registra o acesso pelo RPC log_quote_action com os três argumentos do banco', async () => {
    rpc.mockResolvedValue({ error: null });

    const ok = await registrarAcessoOrcamento('q-1', 'pdf_downloaded', { quote_number: 'ORC-7' });

    expect(ok).toBe(true);
    expect(rpc).toHaveBeenCalledWith('log_quote_action', {
      _quote_id: 'q-1',
      _action: 'pdf_downloaded',
      _metadata: { quote_number: 'ORC-7' },
    });
  });

  it('não lança nem interrompe a ação do usuário quando o RPC falha', async () => {
    rpc.mockResolvedValue({ error: { message: 'permission denied' } });

    await expect(registrarAcessoOrcamento('q-1', 'viewed')).resolves.toBe(false);
  });

  it('lê quote_audit_logs do orçamento, do mais recente para o mais antigo, com o nome do usuário', async () => {
    const linhas = [
      {
        id: 'a1',
        action: 'viewed',
        created_at: '2026-12-01T10:00:00Z',
        ip_address: '1.2.3.4',
        user_agent: 'Chrome',
        metadata: null,
        user_id: 'u-1',
      },
      {
        id: 'a2',
        action: 'pdf_downloaded',
        created_at: '2026-11-30T09:00:00Z',
        ip_address: null,
        user_agent: null,
        metadata: null,
        user_id: 'u-2',
      },
    ];
    const auditoria = builderAuditoria({ data: linhas, error: null });
    const perfis = builderAuditoria({
      data: [{ user_id: 'u-1', full_name: 'Ana Vendas' }],
      error: null,
    });

    from.mockImplementation((tabela: string) =>
      tabela === 'quote_audit_logs' ? auditoria.builder : perfis.builder,
    );

    const entradas = await buscarAcessosOrcamento('q-9');

    expect(from).toHaveBeenCalledWith('quote_audit_logs');
    expect(auditoria.chamadas.eq).toEqual(['quote_id', 'q-9']);
    expect(auditoria.chamadas.order).toEqual(['created_at', { ascending: false }]);
    expect(perfis.chamadas.in).toEqual(['user_id', ['u-1', 'u-2']]);
    expect(entradas.map((e) => e.user_name)).toEqual(['Ana Vendas', 'Usuário']);
  });

  it('propaga erro de leitura para a tela mostrar o estado de falha', async () => {
    const auditoria = builderAuditoria({ data: null, error: { message: 'RLS bloqueou' } });
    from.mockReturnValue(auditoria.builder);

    await expect(buscarAcessosOrcamento('q-9')).rejects.toThrow('RLS bloqueou');
  });
});
