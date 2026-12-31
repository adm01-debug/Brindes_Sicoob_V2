import { describe, expect, it } from 'vitest';
import {
  assinaturaPacote,
  descreverDivergencia,
  liberaProducao,
  notaDecisaoValida,
  podeDecidirHandoff,
  podeEnviarHandoff,
  rotuloStatusHandoff,
  varianteStatusHandoff,
  type HandoffFornecedor,
} from '@/lib/sicoob/supplierHandoff';

function handoff(parcial: Partial<HandoffFornecedor> = {}): HandoffFornecedor {
  return {
    handoff_id: 'h1',
    sequence: 1,
    status: 'sent',
    quote_version: 3,
    artwork_version: 2,
    content_sha256: 'a'.repeat(64),
    sent_by: 'u1',
    sent_at: '2026-12-27T12:00:00.000Z',
    decided_at: null,
    decision_note: null,
    divergences: null,
    ...parcial,
  };
}

describe('PLB-41 — passagem ao fornecedor', () => {
  it('bloqueia produção com pacote pendente ou divergente e libera sem pacote', () => {
    expect(liberaProducao(null)).toBe(true);
    expect(liberaProducao(handoff({ status: 'superseded' }))).toBe(false);
    expect(liberaProducao(handoff({ status: 'sent' }))).toBe(false);
    expect(liberaProducao(handoff({ status: 'divergent' }))).toBe(false);
    expect(liberaProducao(handoff({ status: 'accepted' }))).toBe(true);
  });

  it('só permite envio/reenvio antes da produção', () => {
    expect(podeEnviarHandoff('confirmed')).toBe(true);
    expect(podeEnviarHandoff('logistic')).toBe(true);
    expect(podeEnviarHandoff('in_production')).toBe(false);
    expect(podeEnviarHandoff('completed')).toBe(false);
  });

  it('só permite decidir enquanto o pacote aguarda resposta', () => {
    expect(podeDecidirHandoff('sent')).toBe(true);
    expect(podeDecidirHandoff('accepted')).toBe(false);
    expect(podeDecidirHandoff('superseded')).toBe(false);
  });

  it('compõe os motivos de divergência com a observação', () => {
    expect(descreverDivergencia(['cor', 'prazo'], 'Fornecedor avisou por telefone')).toBe(
      'Motivos: Cor ou material diferente; Prazo inviável. Fornecedor avisou por telefone',
    );
    expect(descreverDivergencia([], '  sem motivos  ')).toBe('sem motivos');
    expect(descreverDivergencia(['outro'], '')).toBe('Motivos: Outro motivo (descrever).');
  });

  it('exige nota mínima apenas em pacote aguardando resposta', () => {
    expect(notaDecisaoValida('sent', [], 'curto')).toBe(false);
    expect(notaDecisaoValida('sent', [], 'resposta completa')).toBe(true);
    expect(notaDecisaoValida('accepted', [], 'resposta completa')).toBe(false);
  });

  it('rotula e assina o pacote para a UI', () => {
    expect(rotuloStatusHandoff('divergent')).toBe('Divergência registrada');
    expect(rotuloStatusHandoff('desconhecido')).toBe('desconhecido');
    expect(varianteStatusHandoff('accepted')).toBe('default');
    expect(varianteStatusHandoff('divergent')).toBe('destructive');
    expect(assinaturaPacote(null)).toBe('—');
    expect(assinaturaPacote('abcdef0123456789')).toBe('abcdef012345');
  });
});