import { describe, expect, it } from 'vitest';
import {
  isFechamentoBloqueado,
  resumoConciliacao,
  rotuloBloqueio,
  rotuloRecebimento,
} from '@/lib/sicoob/budgetCloseBlockers';

describe('vocabulario da conciliacao tripla (PLB-43)', () => {
  it('traduz os motivos devolvidos pela RPC e preserva motivo desconhecido', () => {
    expect(rotuloBloqueio('pedido_entregue_sem_documento_fiscal')).toBe(
      'Pedido entregue sem documento fiscal',
    );
    expect(rotuloBloqueio('motivo_novo')).toBe('motivo_novo');
  });

  it('traduz o estado de recebimento', () => {
    expect(rotuloRecebimento('parcial')).toBe('Recebido em parte');
    expect(rotuloRecebimento(null)).toBe('-');
    expect(rotuloRecebimento('estado_novo')).toBe('estado_novo');
  });

  it('reconhece a trava de fechamento pelo codigo e pela marca da mensagem', () => {
    expect(
      isFechamentoBloqueado({
        code: '23514',
        message: 'Competência 12/2026 não pode ser encerrada: verba_divergente.',
      }),
    ).toBe(true);
    expect(isFechamentoBloqueado({ code: '23514', message: 'outra violacao de check' })).toBe(false);
    expect(
      isFechamentoBloqueado({ code: '42501', message: 'não pode ser encerrada' }),
    ).toBe(false);
    expect(isFechamentoBloqueado(null)).toBe(false);
  });

  it('resume quitados, pendencias e valor ainda nao pago', () => {
    const resumo = resumoConciliacao([
      { quitado: true, valor_pendente: 0 },
      { quitado: false, valor_pendente: 120.5 },
      { quitado: null, valor_pendente: 79.5 },
    ]);

    expect(resumo).toEqual({ pedidos: 3, quitados: 1, pendentes: 2, valorPendente: 200 });
  });

  it('resume lista vazia sem quebrar', () => {
    expect(resumoConciliacao(undefined)).toEqual({
      pedidos: 0,
      quitados: 0,
      pendentes: 0,
      valorPendente: 0,
    });
  });
});