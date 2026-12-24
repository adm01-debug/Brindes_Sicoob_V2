import { describe, expect, it } from 'vitest';
import {
  calcularCronogramaDaCampanha,
  rotuloMarco,
  type DuracaoDosMarcos,
} from '@/lib/sicoob/campaignTimeline';

const HOJE = new Date(2026, 11, 1); // 2026-12-01
const DURACOES: DuracaoDosMarcos = { arte: 5, autorizacao: 2, producao: 10, transporte: 3 };

describe('calcularCronogramaDaCampanha (PLC-62 / PLB-15)', () => {
  it('sem data limite nao inventa cronograma', () => {
    const r = calcularCronogramaDaCampanha(null, DURACOES, HOJE);

    expect(r.marcos).toEqual([]);
    expect(r.inviavel).toBe(false);
    expect(r.proximaAcao).toBeNull();
  });

  it('encadeia os marcos de tras para frente a partir da data limite', () => {
    const r = calcularCronogramaDaCampanha('2026-12-31', DURACOES, HOJE);

    // transporte termina na data limite e comeca 3 dias antes
    expect(r.marcos.map((m) => m.marco)).toEqual([
      'arte',
      'autorizacao',
      'producao',
      'transporte',
    ]);
    const transporte = r.marcos[3];
    expect(transporte.fim).toBe('2026-12-31');
    expect(transporte.inicio).toBe('2026-12-28');

    // cada marco termina onde o seguinte comeca
    expect(r.marcos[2].fim).toBe(transporte.inicio);
    expect(r.marcos[1].fim).toBe(r.marcos[2].inicio);
    expect(r.marcos[0].fim).toBe(r.marcos[1].inicio);
    expect(r.marcos[0].inicio).toBe('2026-12-11');
  });

  it('aponta os marcos ja vencidos e a proxima acao', () => {
    // 20 dias restantes contra 20 dias de duracao total: a arte ja comecou
    const r = calcularCronogramaDaCampanha('2026-12-21', DURACOES, HOJE);

    expect(r.atrasados).toEqual(['arte']);
    expect(r.proximaAcao).toBe('autorizacao');
    expect(r.inviavel).toBe(false);
  });

  it('marca inviavel quando nenhum marco cabe no prazo', () => {
    const r = calcularCronogramaDaCampanha('2026-12-05', DURACOES, HOJE);

    expect(r.inviavel).toBe(true);
    expect(r.atrasados).toHaveLength(4);
    expect(r.proximaAcao).toBeNull();
  });

  it('duracao zero ainda gera o marco, no mesmo dia do limite', () => {
    const zero: DuracaoDosMarcos = { arte: 0, autorizacao: 0, producao: 0, transporte: 0 };
    const r = calcularCronogramaDaCampanha('2026-12-31', zero, HOJE);

    expect(r.marcos).toHaveLength(4);
    expect(r.marcos.every((m) => m.inicio === '2026-12-31' && m.fim === '2026-12-31')).toBe(true);
    expect(r.inviavel).toBe(false);
  });

  it('atravessa a virada do ano sem perder dia', () => {
    const r = calcularCronogramaDaCampanha('2027-01-02', DURACOES, HOJE);
    const transporte = r.marcos[3];

    expect(transporte.inicio).toBe('2026-12-30');
  });

  it('todo marco tem rotulo humano', () => {
    const r = calcularCronogramaDaCampanha('2026-12-31', DURACOES, HOJE);

    expect(r.marcos.every((m) => rotuloMarco(m.marco).length > 0)).toBe(true);
  });
});
