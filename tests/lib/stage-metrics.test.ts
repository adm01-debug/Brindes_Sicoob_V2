import { describe, expect, it } from 'vitest';
import {
  calcularTemposDeEtapa,
  filtrarPorPeriodo,
  formatarDuracao,
  type EventoStatus,
} from '@/lib/sicoob/stageMetrics';

const evento = (order_id: string, new_status: string, created_at: string): EventoStatus => ({
  order_id,
  previous_status: null,
  new_status,
  created_at,
});

describe('SIC-123 — métricas por etapa', () => {
  it('mede a duração entre entrar e sair do status', () => {
    const eventos = [
      evento('a', 'pending', '2026-01-01T00:00:00Z'),
      evento('a', 'waiting_approval', '2026-01-01T02:00:00Z'),
      evento('a', 'confirmed', '2026-01-01T06:00:00Z'),
    ];
    const resultado = calcularTemposDeEtapa(eventos);
    const pendente = resultado.etapas.find((e) => e.status === 'pending');
    expect(pendente?.mediaHoras).toBe(2);
    expect(pendente?.amostras).toBe(1);
    const aprovacao = resultado.etapas.find((e) => e.status === 'waiting_approval');
    expect(aprovacao?.mediaHoras).toBe(4);
    expect(resultado.pedidosMedidos).toBe(1);
    expect(resultado.cicloTotalMedioHoras).toBe(6);
  });

  it('carrega o denominador por etapa (média não é global)', () => {
    const eventos = [
      evento('a', 'pending', '2026-01-01T00:00:00Z'),
      evento('a', 'confirmed', '2026-01-01T01:00:00Z'),
      evento('b', 'pending', '2026-01-01T00:00:00Z'),
      evento('b', 'confirmed', '2026-01-01T03:00:00Z'),
      evento('c', 'confirmed', '2026-01-01T00:00:00Z'),
      evento('c', 'delivered', '2026-01-01T05:00:00Z'),
    ];
    const resultado = calcularTemposDeEtapa(eventos);
    const pendente = resultado.etapas.find((e) => e.status === 'pending');
    expect(pendente?.amostras).toBe(2);
    expect(pendente?.mediaHoras).toBe(2);
    const confirmado = resultado.etapas.find((e) => e.status === 'confirmed');
    expect(confirmado?.amostras).toBe(1);
  });

  it('ignora timestamp inválido sem gerar duração negativa', () => {
    const eventos = [
      evento('a', 'pending', '2026-01-01T05:00:00Z'),
      evento('a', 'confirmed', '2026-01-01T01:00:00Z'),
    ];
    const resultado = calcularTemposDeEtapa(eventos);
    // Reordenado pelo timestamp: 01:00 confirmed → 05:00 pending = 4h reais, nunca -4h.
    expect(resultado.etapas).toHaveLength(1);
    expect(resultado.etapas[0].mediaHoras).toBe(4);
  });

  it('ordena eventos fora de sequência antes de medir', () => {
    const eventos = [
      evento('a', 'confirmed', '2026-01-01T04:00:00Z'),
      evento('a', 'pending', '2026-01-01T00:00:00Z'),
      evento('a', 'waiting_approval', '2026-01-01T02:00:00Z'),
    ];
    const resultado = calcularTemposDeEtapa(eventos);
    expect(resultado.etapas.find((e) => e.status === 'pending')?.mediaHoras).toBe(2);
  });

  it('filtra o período antes de calcular', () => {
    const eventos = [
      evento('a', 'pending', '2025-12-31T00:00:00Z'),
      evento('a', 'confirmed', '2026-01-02T00:00:00Z'),
    ];
    const filtrados = filtrarPorPeriodo(eventos, new Date('2026-01-01T00:00:00Z'), new Date('2026-01-31T00:00:00Z'));
    expect(filtrados).toHaveLength(1);
  });

  it('formata duração e nunca inventa média sem amostra', () => {
    expect(formatarDuracao(null)).toBe('sem amostra');
    expect(formatarDuracao(0.5)).toBe('30 min');
    expect(formatarDuracao(3)).toBe('3.0 h');
    expect(formatarDuracao(72)).toBe('3.0 dias');
  });
});
