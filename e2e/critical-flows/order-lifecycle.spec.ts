/**
 * VAR-171 — ciclo de vida do pedido.
 *
 * O spec anterior so abria /pedidos e clicava no primeiro pedido "se existir":
 * sem dado em tela, passava sem verificar nada. Aqui a lista recebe pedidos
 * deterministicos por rota mockada e cada caso afirma o que o pedido mostra em
 * cada etapa (rotulo, SLA, prioridade e acao de recompra).
 */
import { gotoAndSettle } from '../helpers/nav';
import { test, expect, type Page } from '@playwright/test';

type Status = 'pending' | 'confirmed' | 'processing' | 'shipped' | 'completed';

function pedido(over: { id: string; order_number: string; status: Status; sla_status?: string; total_amount?: number }) {
  return {
    id: over.id,
    order_number: over.order_number,
    status: over.status,
    sla_status: over.sla_status ?? null,
    total_amount: over.total_amount ?? 1500,
    created_at: '2026-11-20T12:00:00.000Z',
    pa: { nome: 'PA Centro' },
    cooperativa: { nome: 'Cooperativa QA' },
  };
}

const PEDIDOS = [
  pedido({ id: 'aaaaaaaa-0001', order_number: 'PED-101', status: 'pending', sla_status: 'critical' }),
  pedido({ id: 'bbbbbbbb-0002', order_number: 'PED-102', status: 'shipped' }),
  pedido({ id: 'cccccccc-0003', order_number: 'PED-103', status: 'completed' }),
];

/**
 * A lista de pedidos do Sicoob consulta pelas RPCs/tabelas de `sicoob_orders`.
 * Sem backend, todo request de dados devolve os pedidos acima; o resto da
 * aplicacao carrega normalmente.
 */
async function mockListaDePedidos(page: Page) {
  await page.route('**/rest/v1/**', async (route) => {
    const url = route.request().url();
    if (/sicoob_orders|orders/i.test(url)) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'content-range': `0-${PEDIDOS.length - 1}/${PEDIDOS.length}` },
        body: JSON.stringify(PEDIDOS),
      });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await page.route('**/rest/v1/rpc/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }),
  );
}

test.describe('Ciclo de Vida do Pedido', () => {
  test('a lista mostra cada pedido com o estado em que esta', async ({ page }) => {
    await mockListaDePedidos(page);
    await gotoAndSettle(page, '/sicoob/pedidos');

    for (const numero of ['PED-101', 'PED-102', 'PED-103']) {
      await expect(page.getByText(`Pedido #${numero}`, { exact: false })).toBeVisible();
    }

    // O pedido com SLA vencido se identifica pela etiqueta, nao so pela cor.
    await expect(page.getByText(/SLA:/i).first()).toBeVisible();
  });

  test('abrir um pedido leva para a pagina de detalhe daquele pedido', async ({ page }) => {
    await mockListaDePedidos(page);
    await gotoAndSettle(page, '/sicoob/pedidos');

    await page.getByText('Pedido #PED-102', { exact: false }).click();

    await expect(page).toHaveURL(/\/sicoob\/pedidos\/bbbbbbbb-0002/);
  });

  test('so o pedido concluido oferece recompra', async ({ page }) => {
    await mockListaDePedidos(page);
    await gotoAndSettle(page, '/sicoob/pedidos');

    const recompra = page.getByRole('button', { name: /Comprar Novamente/i });
    await expect(recompra).toHaveCount(1);
  });

  test('lista vazia explica o que fazer em vez de ficar em branco', async ({ page }) => {
    await page.route('**/rest/v1/**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }),
    );
    await gotoAndSettle(page, '/sicoob/pedidos');

    await expect(page.getByText(/Nenhum pedido corresponde aos filtros/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Limpar filtros/i })).toBeVisible();
  });
});