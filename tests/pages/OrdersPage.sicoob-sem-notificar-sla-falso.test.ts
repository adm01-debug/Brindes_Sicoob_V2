/**
 * O botão "Notificar SLA" das ações em lote só fazia
 * `toast.success("Alertas enviados para N pedidos")` — sem mutation, sem
 * `functions.invoke` e sem `.rpc(`. O gestor selecionava os pedidos atrasados,
 * lia a confirmação e saía acreditando que os responsáveis foram cobrados.
 *
 * Não foi substituído por chamada nova porque o alerta **já é automático**: o
 * trigger `tr_record_sicoob_order_status_event` grava a notificação no instante
 * em que o SLA do pedido vira crítico. Cobrança manual fora desse evento é
 * regra de negócio nova (quem recebe, se repete) e exige RPC com policy.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const pagina = readFileSync('src/pages/sicoob/orders/OrdersPage.tsx', 'utf8');
const migration = readFileSync(
  'supabase/migrations/20260912110000_sicoob_order_status_events.sql',
  'utf8',
);

describe('OrdersPage do Sicoob: nenhuma ação em lote confirma envio que não acontece', () => {
  it('não existe mais botão que só dispara toast de alerta enviado', () => {
    expect(pagina).not.toContain('Notificar SLA</Button>');
    expect(pagina).not.toMatch(/toast\.success\(`Alertas enviados para/);
  });

  it('todo onClick do card de ações em lote aponta para código real', () => {
    const card = pagina.slice(
      pagina.indexOf('function BulkActions'),
      pagina.indexOf('function DateRangeButton'),
    );
    const handlers = [...card.matchAll(/onClick=\{([^}]*)\}/g)].map((m) => m[1]);
    expect(handlers.length).toBeGreaterThan(0);
    for (const handler of handlers) {
      // `toast` sozinho num handler de ação em lote é confirmação sem efeito.
      expect(handler, handler).not.toMatch(/^\(\)\s*=>\s*toast\./);
    }
  });

  it('o caminho automático que torna o botão desnecessário continua no repositório', () => {
    expect(migration).toContain("'Alerta: SLA crítico'");
    expect(migration).toContain('v_sla_became_critical');
    expect(migration).toContain('tr_record_sicoob_order_status_event');
  });
});
