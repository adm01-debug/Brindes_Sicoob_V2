import { describe, expect, it } from 'vitest';
import { canEditOrderDistribution, parseDistributionCsv } from '@/lib/sicoob/orderDistribution';

describe('canEditOrderDistribution', () => {
  it('permite editar nos estágios comerciais e de produção', () => {
    expect(canEditOrderDistribution('draft')).toBe(true);
    expect(canEditOrderDistribution('confirmed')).toBe(true);
    expect(canEditOrderDistribution('in_production')).toBe(true);
  });

  it('bloqueia a partir da separação física', () => {
    expect(canEditOrderDistribution('in_separation')).toBe(false);
    expect(canEditOrderDistribution('in_transit')).toBe(false);
    expect(canEditOrderDistribution('delivered')).toBe(false);
    expect(canEditOrderDistribution('cancelled')).toBe(false);
  });
});

describe('parseDistributionCsv', () => {
  const items = [
    { order_item_id: 'item-1', product_name: 'Caneta Sicoob Verde' },
    { order_item_id: 'item-2', product_name: 'Agenda 2027' },
  ];

  it('importa linhas válidas e casa produto por nome (case-insensitive)', () => {
    const csv = 'PA001;caneta sicoob verde;50;2027-03-01;Entregar na recepção\nPA002;Agenda 2027;10';
    const result = parseDistributionCsv(csv, items);
    expect(result.errors).toEqual([]);
    expect(result.rows).toEqual([
      { pa_codigo: 'PA001', order_item_id: 'item-1', quantity: 50, required_date: '2027-03-01', restrictions: 'Entregar na recepção' },
      { pa_codigo: 'PA002', order_item_id: 'item-2', quantity: 10, required_date: null, restrictions: null },
    ]);
  });

  it('ignora o cabeçalho opcional', () => {
    const csv = 'codigo_pa;produto;quantidade;data_necessaria;restricoes\nPA001;Agenda 2027;5';
    const result = parseDistributionCsv(csv, items);
    expect(result.errors).toEqual([]);
    expect(result.rows).toHaveLength(1);
  });

  it('reporta produto não encontrado e quantidade inválida', () => {
    const csv = 'PA001;Produto Inexistente;5\nPA002;Agenda 2027;0';
    const result = parseDistributionCsv(csv, items);
    expect(result.rows).toEqual([]);
    expect(result.errors).toHaveLength(2);
    expect(result.errors[0]).toMatch(/não encontrado/);
    expect(result.errors[1]).toMatch(/inválida/);
  });

  it('aceita data inválida ignorando o campo e reportando aviso', () => {
    const csv = 'PA001;Agenda 2027;5;31/12/2027';
    const result = parseDistributionCsv(csv, items);
    expect(result.rows).toEqual([
      { pa_codigo: 'PA001', order_item_id: 'item-2', quantity: 5, required_date: null, restrictions: null },
    ]);
    expect(result.errors).toHaveLength(1);
  });
});