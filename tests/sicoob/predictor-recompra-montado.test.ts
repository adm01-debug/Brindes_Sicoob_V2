/**
 * O componente de sinais de recompra existia, tinha hook e lib prontos e
 * nenhuma tela o montava — trabalho de agente entregue pela metade. Renderizar
 * a pagina inteira exigiria mocks de jsPDF, XLSX, calendario e services; o
 * contrato que importa aqui e que a tela de Pedidos do Sicoob o monte.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const origem = readFileSync(
  join(process.cwd(), 'src/pages/sicoob/orders/OrdersPage.tsx'),
  'utf8',
);

describe('sinais de recompra na tela de pedidos', () => {
  it('a pagina de pedidos importa o componente', () => {
    expect(origem).toContain('import { AIOrderPredictor } from "@/components/sicoob/orders/AIOrderPredictor";');
  });

  it('a pagina de pedidos monta o componente', () => {
    expect(origem).toMatch(/<AIOrderPredictor \/>/);
  });
});
