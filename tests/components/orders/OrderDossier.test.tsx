import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SicoobOrder } from '@/types/sicoob/orders';

const mocks = vi.hoisted(() => ({
  tables: {} as Record<string, { data: unknown; error: unknown }>,
  queried: [] as string[],
  roles: [] as string[],
  save: vi.fn(),
  autoTable: vi.fn(),
  toast: {
    loading: vi.fn(() => 'toast-id'),
    dismiss: vi.fn(),
    success: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('@/integrations/supabase/client', () => {
  const from = (table: string) => {
    mocks.queried.push(table);
    const result = mocks.tables[table] ?? { data: [], error: null };
    const builder: Record<string, unknown> = {
      then: (resolve: (value: unknown) => unknown) => Promise.resolve(result).then(resolve),
    };
    for (const method of ['select', 'eq', 'in', 'single', 'maybeSingle'])
      builder[method] = () => builder;
    return builder;
  };
  return {
    supabase: {
      from,
      auth: {
        getSession: async () => ({ data: { session: { user: { id: 'viewer' } } } }),
        getUser: async () => ({ data: { user: { id: 'viewer' } } }),
      },
    },
  };
});

vi.mock('@/services/authService', () => ({
  authService: {
    queryRoles: async () => ({ data: mocks.roles.map((role) => ({ role })), error: null }),
    fetchProfile: async () => ({ data: { user_id: 'viewer', pa_id: 'outro-pa' }, error: null }),
  },
}));

vi.mock('sonner', () => ({ toast: mocks.toast }));
vi.mock('jspdf-autotable', () => ({
  default: (doc: { lastAutoTable?: { finalY: number } }, options: unknown) => {
    mocks.autoTable(options);
    doc.lastAutoTable = { finalY: 100 };
  },
}));
vi.mock('jspdf', () => ({
  jsPDF: class {
    setFillColor() {}
    rect() {}
    setTextColor() {}
    setFontSize() {}
    text() {}
    setDrawColor() {}
    setLineWidth() {}
    addPage() {}
    save = mocks.save;
  },
}));

import { OrderHistoryTimeline } from '@/components/orders/OrderHistoryTimeline';
import { loadOrderDossier } from '@/services/sicoob/orderDossierService';
import { exportOrderDossier } from '@/utils/sicoob/orderDossierExport';

const ok = (data: unknown) => ({ data, error: null });
const fail = () => ({ data: null, error: new Error('indisponível') });

function renderTimeline() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <OrderHistoryTimeline orderId="pedido-1" />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.queried.length = 0;
  mocks.roles = ['supervisor'];
  mocks.tables = {
    sicoob_orders: ok({
      pa_id: 'pa-1',
      cooperative_id: 'coop-1',
      created_by: 'comprador',
      source_quote_id: 'proposta-1',
      source_quote_snapshot: { quote_number: 'ORC-9' },
    }),
    quotes: ok({ quote_number: 'ORC-9', version: 3 }),
    sicoob_order_history: ok([
      {
        id: 'h1',
        user_id: 'comprador',
        previous_status: 'draft',
        new_status: 'pending',
        comment: null,
        created_at: '2026-12-01T10:00:00Z',
      },
    ]),
    sicoob_approval_requests: ok([
      {
        id: 'a1',
        status: 'approved',
        requester_id: 'comprador',
        approver_id: 'gestor-sem-perfil',
        amount_at_request: 500,
        request_reason: 'Campanha',
        rejection_reason: null,
        created_at: '2026-12-02T10:00:00Z',
        updated_at: '2026-12-03T10:00:00Z',
      },
    ]),
    profiles: ok([{ user_id: 'comprador', full_name: 'Ana Compradora' }]),
  };
});

describe('loadOrderDossier', () => {
  it('une as fontes em ordem decrescente, com ator conhecido ou identificado pelo ID', async () => {
    const dossier = await loadOrderDossier('pedido-1');

    expect(dossier.events.map((event) => event.title)).toEqual([
      'Aprovação concedida',
      'Aprovação solicitada',
      'Status: Pendente',
    ]);
    expect(dossier.events[0]?.actor).toBe('Usuário gestor-s');
    expect(dossier.events[1]?.actor).toBe('Ana Compradora');
    expect(dossier.quote).toEqual({ number: 'ORC-9', version: 3 });
    expect(dossier.failed).toEqual([]);
    expect(dossier.restricted).toEqual([]);
  });

  it('usa o número gravado no pedido quando a RLS esconde a proposta', async () => {
    mocks.tables.quotes = ok(null);

    const dossier = await loadOrderDossier('pedido-1');

    expect(dossier.quote).toEqual({ number: 'ORC-9', version: null });
  });

  it('não consulta pagamentos nem notas para quem não vê essas abas', async () => {
    mocks.roles = ['vendedor'];

    const dossier = await loadOrderDossier('pedido-1');

    expect(dossier.restricted).toEqual(['invoices', 'payments']);
    expect(mocks.queried).not.toContain('sicoob_order_payments');
    expect(mocks.queried).not.toContain('sicoob_order_invoices');
  });
});

describe('OrderHistoryTimeline', () => {
  it('mostra o que carregou e aponta a fonte que falhou', async () => {
    mocks.tables.pa_budget_entries = fail();

    renderTimeline();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar: Verba do PA.',
    );
    expect(screen.getByText('Aprovação concedida')).toBeInTheDocument();
  });

  it('mostra o estado vazio quando não há evento', async () => {
    mocks.tables.sicoob_order_history = ok([]);
    mocks.tables.sicoob_approval_requests = ok([]);

    renderTimeline();

    expect(await screen.findByText('Nenhum evento registrado no histórico.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('exportOrderDossier', () => {
  const options = {
    orderData: {
      id: 'pedido-1',
      order_number: '42',
      created_at: '2026-12-01T10:00:00Z',
      status: 'pending',
    } as SicoobOrder,
    orderItems: [],
    orderHistory: [],
    orderTotal: 500,
  };

  it('salva o PDF completo sem aviso de falha', async () => {
    await exportOrderDossier(options);

    expect(mocks.save).toHaveBeenCalledWith('Dossie-Sicoob-42.pdf');
    expect(mocks.toast.success).toHaveBeenCalledWith('Dossiê exportado com sucesso');
    expect(mocks.toast.warning).not.toHaveBeenCalled();
    expect(mocks.toast.error).not.toHaveBeenCalled();
  });

  it('gera o PDF e avisa quando uma fonte falha', async () => {
    mocks.tables.sicoob_order_payments = fail();

    await exportOrderDossier(options);

    const timeline = mocks.autoTable.mock.calls[mocks.autoTable.mock.calls.length - 1]?.[0] as {
      body: string[][];
    };
    expect(timeline.body[0]).toEqual(['---', 'Pagamentos', 'Não foi possível carregar', '---']);
    expect(mocks.save).toHaveBeenCalledWith('Dossie-Sicoob-42.pdf');
    expect(mocks.toast.warning).toHaveBeenCalledWith('Dossiê gerado incompleto', {
      description: 'Não foi possível carregar: Pagamentos.',
    });
    expect(mocks.toast.dismiss).toHaveBeenCalledWith('toast-id');
    expect(mocks.toast.success).not.toHaveBeenCalled();
  });

  it('gera um único PDF quando a exportação é repetida antes de terminar', async () => {
    await Promise.all([
      exportOrderDossier(options),
      exportOrderDossier(options),
      exportOrderDossier(options),
    ]);
    expect(mocks.save).toHaveBeenCalledTimes(1);

    await exportOrderDossier(options);
    expect(mocks.save).toHaveBeenCalledTimes(2);
  });

  it('marca o dossiê como incompleto quando os itens não podem ser lidos', async () => {
    mocks.tables.sicoob_order_items = fail();

    await exportOrderDossier(options);

    expect(mocks.save).toHaveBeenCalledWith('Dossie-Sicoob-42.pdf');
    expect(mocks.toast.warning).toHaveBeenCalledWith('Dossiê gerado incompleto', {
      description: 'Não foi possível carregar: Itens do pedido.',
    });
  });

  it('relê os itens quando a tela ainda não os tem', async () => {
    mocks.tables.sicoob_order_items = ok([
      { product_name: 'Caneca', quantity: 2, unit_price: 250 },
    ]);

    await exportOrderDossier(options);

    const items = mocks.autoTable.mock.calls[0]?.[0] as { body: string[][] };
    expect(items.body.map((row) => row[0])).toEqual(['Caneca']);
    expect(mocks.toast.warning).not.toHaveBeenCalled();
  });

  it('mostra o total do rodapé com os centavos', async () => {
    await exportOrderDossier({ ...options, orderTotal: 1250.5 });

    const items = mocks.autoTable.mock.calls[0]?.[0] as { foot: string[][] };
    expect(items.foot[0]?.[3]?.replace(/\s/g, ' ')).toBe('R$ 1.250,50');
  });

  it('mostra erro quando o PDF não pode ser salvo', async () => {
    mocks.save.mockImplementationOnce(() => {
      throw new Error('bloqueado');
    });

    await exportOrderDossier(options);

    expect(mocks.toast.error).toHaveBeenCalledWith('Não foi possível gerar o dossiê', {
      description: 'bloqueado',
    });
    expect(mocks.toast.success).not.toHaveBeenCalled();
  });
});
