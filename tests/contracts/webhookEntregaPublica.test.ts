// QA-23 — contrato publico da entrega de webhook (n8n, Bitrix, qualquer destino).
//
// Por que este arquivo existe, se `dispatch-policy.test.ts` ja cobre o mesmo
// codigo: aquele teste e *interno*. Ele afirma "buildDeliveryBody devolve o que
// buildDeliveryBody devolve" — renomear `data` para `payload` mantem o teste
// verde e quebra todo n8n do ecossistema, em silencio.
//
// Aqui o envelope e escrito a mao, como o consumidor le. Mudar o formato de
// entrega passa a exigir mudar este arquivo de proposito — que e a unica forma
// de o fornecedor saber que quebrou contrato com quem consome.

import { describe, expect, it } from 'vitest';
import {
  buildDeliveryBody,
  buildDeliveryHeaders,
} from '../../supabase/functions/webhook-dispatcher/dispatch-policy.ts';

/** O que um workflow n8n le hoje. Alterar este objeto e anunciar quebra. */
const ENVELOPE_PUBLICO = {
  event: 'quote.updated',
  timestamp: '2026-12-24T00:00:00.000Z',
  data: { quote_id: 'q-1', status: 'aprovado' },
};

const CABECALHOS_PUBLICOS = [
  'Content-Type',
  'User-Agent',
  'X-Event',
  'X-Webhook-Id',
  'X-Signature-256',
  'X-Delivery-Attempt',
];

describe('QA-23 — contrato de entrega do webhook', () => {
  it('o corpo tem exatamente event, timestamp e data — nenhuma chave a mais', () => {
    const corpo = JSON.parse(
      buildDeliveryBody({
        event: ENVELOPE_PUBLICO.event,
        payload: ENVELOPE_PUBLICO.data,
        timestamp: ENVELOPE_PUBLICO.timestamp,
      }),
    );
    expect(Object.keys(corpo).sort()).toEqual(['data', 'event', 'timestamp']);
    expect(corpo).toEqual(ENVELOPE_PUBLICO);
  });

  it('payload ausente vira null, nunca undefined nem chave faltando', () => {
    const corpo = JSON.parse(
      buildDeliveryBody({ event: 'x', payload: undefined, timestamp: 't' }),
    );
    expect(corpo).toHaveProperty('data', null);
  });

  it('o cabecalho X-Event repete o event do corpo (consumidor nao precisa parsear)', () => {
    const h = buildDeliveryHeaders({ event: 'quote.updated', webhookId: 'w-1' });
    expect(h['X-Event']).toBe('quote.updated');
  });

  it('a assinatura e anunciada com o prefixo sha256=, como o consumidor espera', () => {
    const h = buildDeliveryHeaders({ event: 'e', webhookId: 'w', signature: 'deadbeef' });
    expect(h['X-Signature-256']).toBe('sha256=deadbeef');
  });

  it('sem segredo nao ha cabecalho de assinatura (ausencia e o sinal, nao string vazia)', () => {
    const h = buildDeliveryHeaders({ event: 'e', webhookId: 'w', signature: null });
    expect(h['X-Signature-256']).toBeUndefined();
  });

  it('todos os cabecalhos publicos existem na entrega assinada de producao', () => {
    const h = buildDeliveryHeaders({
      event: 'e',
      webhookId: 'w',
      attempt: 1,
      signature: 'abc',
    });
    for (const nome of CABECALHOS_PUBLICOS) {
      expect(h, `cabecalho ${nome} desapareceu do contrato`).toHaveProperty(nome);
    }
    expect(h['Content-Type']).toBe('application/json');
  });

  it('o modo de teste e sinalizado sem ambiguidade', () => {
    const h = buildDeliveryHeaders({ event: 'e', webhookId: 'w', testMode: true });
    expect(h['X-Test-Mode']).toBe('1');
  });
});
