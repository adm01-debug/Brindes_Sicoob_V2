import { describe, expect, it, vi } from 'vitest';
import {
  LOG_PAYLOAD_MAX_CHARS,
  LOG_RESPONSE_MAX_CHARS,
  COLUNAS_DESTINO,
  despacharParaDestinos,
  entregarParaDestino,
  payloadParaLog,
  planejarTentativas,
  truncarResposta,
  type DestinoNotificacao,
  type EntregaDeps,
  type LinhaDeLog,
  type RespostaExterna,
} from '../../supabase/functions/webhook-dispatcher/notification-configs';
import { CIRCUIT_BREAKER_THRESHOLD } from '../../supabase/functions/webhook-dispatcher/dispatch-policy';

const destino = (extra: Partial<DestinoNotificacao> = {}): DestinoNotificacao => ({
  id: 'd1',
  name: 'CRM',
  url: 'https://crm.exemplo.com/hook',
  secret_ref: 'OUTBOUND_WEBHOOK_SECRET_NOTIF_ABC',
  max_retries: 2,
  retry_delay_seconds: 10,
  is_active: true,
  ...extra,
});

/**
 * `falhasAnteriores` simula o contador que o banco já tem: a função SQL
 * `registrar_entrega_webhook_config` soma 1 e decide o breaker (provado em
 * Postgres descartável; aqui só o contrato com o despachante).
 */
function montar(respostas: Array<RespostaExterna | Error>, segredo: string | null = 'segredo-123', falhasAnteriores = 0) {
  const logs: LinhaDeLog[] = [];
  const registros: Array<[string, boolean, number]> = [];
  const enviados: Array<{ url: string; headers: Record<string, string>; body: string }> = [];
  const esperas: number[] = [];
  let i = 0;
  const deps: EntregaDeps = {
    banco: {
      gravarLog: async (linha) => { logs.push(linha); },
      registrarEntrega: async (id, sucesso, limite) => {
        registros.push([id, sucesso, limite]);
        const falhas = sucesso ? 0 : falhasAnteriores + 1;
        return { consecutive_failures: falhas, is_active: !(falhas >= limite), auto_disabled: !sucesso && falhas >= limite };
      },
    },
    enviar: async (url, init) => {
      enviados.push({ url, headers: init.headers, body: init.body });
      const r = respostas[Math.min(i++, respostas.length - 1)] ?? ok(200);
      if (r instanceof Error) throw r;
      return r;
    },
    resolverAssinatura: async (ref) => {
      if (!ref) return { exigeAssinatura: false, segredo: null, erro: null };
      return segredo
        ? { exigeAssinatura: true, segredo, erro: null }
        : { exigeAssinatura: true, segredo: null, erro: `Segredo "${ref}" nao esta em integration_credentials` };
    },
    assinar: async (corpo, chave) => `assinatura(${chave}:${corpo.length})`,
    esperar: async (ms) => { esperas.push(ms); },
    agora: () => new Date('2026-12-09T12:00:00.000Z'),
  };
  return { deps, logs, registros, enviados, esperas };
}

function em<T>(lista: T[], i: number): T {
  const v = lista[i];
  if (v === undefined) throw new Error(`faltou o item ${i}`);
  return v;
}

const ok = (status = 200, texto = 'ok'): RespostaExterna => ({ status, ok: status < 400, texto });

describe('planejarTentativas', () => {
  it('3 repetições com 10 s cabem no orçamento de 45 s', () => {
    expect(planejarTentativas(3, 10)).toEqual({ attempts: 4, delayMs: 10_000 });
  });

  it('espera pedida de 60 s cai para 15 s e as repetições para o que cabe em 45 s', () => {
    expect(planejarTentativas(10, 60)).toEqual({ attempts: 4, delayMs: 15_000 });
  });

  it('zero repetições é uma tentativa só', () => {
    expect(planejarTentativas(0, 30).attempts).toBe(1);
  });

  it('valores nulos ou absurdos usam o padrão e nunca zeram as tentativas', () => {
    expect(planejarTentativas(null, null).attempts).toBeGreaterThanOrEqual(1);
    expect(planejarTentativas(-5, -1).attempts).toBe(1);
    expect(planejarTentativas(999, 0).attempts).toBe(11);
  });
});

describe('truncamento para o log', () => {
  it('resposta acima de 2 KB é cortada e marcada', () => {
    const t = truncarResposta('x'.repeat(5000));
    expect(t.startsWith('x'.repeat(LOG_RESPONSE_MAX_CHARS))).toBe(true);
    expect(t.endsWith('…[truncado]')).toBe(true);
    expect(truncarResposta(null)).toBe('');
    expect(truncarResposta('curta')).toBe('curta');
  });

  it('payload pequeno vira objeto; acima do teto vira só o resumo', () => {
    expect(payloadParaLog('{"a":1}')).toEqual({ a: 1 });
    const grande = JSON.stringify({ x: 'y'.repeat(LOG_PAYLOAD_MAX_CHARS) });
    expect(payloadParaLog(grande)).toEqual({ truncado: true, tamanho_caracteres: grande.length });
  });

  it('o select de destinos nunca pede a coluna legada secret', () => {
    expect(COLUNAS_DESTINO.split(',').map((c) => c.trim())).not.toContain('secret');
  });
});

describe('entregarParaDestino', () => {
  it('entrega assinada: cabeçalho X-Signature-256, 1 log e entrega registrada como sucesso', async () => {
    const t = montar([ok(200, 'recebido')]);
    const r = await entregarParaDestino(t.deps, destino(), 'quote.created', { id: 1 });

    expect(r).toMatchObject({ webhook_id: 'd1', status: 'success', attempts: 1, status_code: 200, consecutive_failures: 0 });
    expect(t.enviados).toHaveLength(1);
    expect(em(t.enviados, 0).headers['X-Signature-256']).toMatch(/^sha256=assinatura\(segredo-123:/);
    expect(em(t.enviados, 0).headers['X-Event']).toBe('quote.created');
    expect(em(t.enviados, 0).headers['X-Webhook-Id']).toBe('d1');
    expect(JSON.parse(em(t.enviados, 0).body)).toMatchObject({ event: 'quote.created', data: { id: 1 } });
    expect(t.logs).toEqual([expect.objectContaining({ webhook_id: 'd1', event_type: 'quote.created', status_code: 200, success: true, attempt_number: 1, response_body: 'recebido' })]);
    expect(t.registros).toEqual([['d1', true, CIRCUIT_BREAKER_THRESHOLD]]);
  });

  it('sem secret_ref a entrega sai sem assinatura (escolha explícita)', async () => {
    const t = montar([ok()]);
    await entregarParaDestino(t.deps, destino({ secret_ref: null }), 'quote.created', {});
    expect(em(t.enviados, 0).headers['X-Signature-256']).toBeUndefined();
  });

  it('repete após falha respeitando a espera e para no primeiro sucesso; 1 log por tentativa', async () => {
    const t = montar([ok(500, 'erro'), new Error('timeout'), ok(200)]);
    const r = await entregarParaDestino(t.deps, destino({ max_retries: 2, retry_delay_seconds: 10 }), 'quote.created', {});

    expect(r).toMatchObject({ status: 'success', attempts: 3 });
    expect(t.esperas).toEqual([10_000, 10_000]);
    expect(t.logs.map((l) => [l.attempt_number, l.status_code, l.success])).toEqual([[1, 500, false], [2, null, false], [3, 200, true]]);
    expect(em(t.logs, 1).response_body).toBe('timeout');
    expect(t.registros).toEqual([['d1', true, CIRCUIT_BREAKER_THRESHOLD]]);
  });

  it('falha em todas as tentativas conta como 1 falha do destino, não como N', async () => {
    const t = montar([ok(503, 'fora')], 'segredo-123', 1);
    const r = await entregarParaDestino(t.deps, destino({ max_retries: 1 }), 'quote.created', {});

    expect(r).toMatchObject({ status: 'failed', attempts: 2, status_code: 503, error: 'HTTP 503', consecutive_failures: 2, auto_disabled: false });
    expect(t.logs).toHaveLength(2);
    expect(t.registros).toEqual([['d1', false, CIRCUIT_BREAKER_THRESHOLD]]);
  });

  it('circuit breaker: o despachante pede o limite ao banco e repassa a decisão devolvida', async () => {
    const t = montar([ok(500)], 'segredo-123', CIRCUIT_BREAKER_THRESHOLD - 1);
    const r = await entregarParaDestino(t.deps, destino({ max_retries: 0 }), 'quote.created', {});
    expect(r).toMatchObject({ consecutive_failures: CIRCUIT_BREAKER_THRESHOLD, auto_disabled: true });
    expect(t.registros).toEqual([['d1', false, CIRCUIT_BREAKER_THRESHOLD]]);
  });

  it('banco que não confirma o registro (null) não derruba a entrega nem inventa decisão', async () => {
    const t = montar([ok(500)]);
    t.deps.banco.registrarEntrega = vi.fn().mockResolvedValue(null);
    const r = await entregarParaDestino(t.deps, destino({ max_retries: 0 }), 'quote.created', {});
    expect(r).toMatchObject({ status: 'failed' });
    expect(r.auto_disabled).toBeUndefined();
    expect(r.consecutive_failures).toBeUndefined();
  });

  it('segredo declarado e ausente: não entrega, loga o motivo e conta como falha', async () => {
    const t = montar([ok()], null);
    const r = await entregarParaDestino(t.deps, destino(), 'quote.created', {});

    expect(t.enviados).toHaveLength(0);
    expect(r).toMatchObject({ status: 'failed', attempts: 1, status_code: null });
    expect(t.logs).toEqual([expect.objectContaining({ status_code: null, success: false, attempt_number: 1 })]);
    expect(em(t.logs, 0).response_body).toContain('integration_credentials');
    expect(t.registros).toEqual([['d1', false, CIRCUIT_BREAKER_THRESHOLD]]);
  });

  it('teste: uma tentativa, grava o log e NÃO mexe em contador nem em breaker', async () => {
    const t = montar([ok(500)]);
    const r = await entregarParaDestino(t.deps, destino({ max_retries: 5 }), 'quote.created', {}, { teste: true });

    expect(r).toMatchObject({ status: 'failed', attempts: 1, status_code: 500 });
    expect(t.logs).toHaveLength(1);
    expect(t.registros).toEqual([]);
    expect(em(t.enviados, 0).headers['X-Test-Mode']).toBe('1');
    expect(JSON.parse(em(t.enviados, 0).body).test).toBe(true);
  });

  it('falha ao gravar o log não derruba nem repete a entrega', async () => {
    const t = montar([ok()]);
    t.deps.banco.gravarLog = vi.fn().mockRejectedValue(new Error('banco fora'));
    const erro = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const r = await entregarParaDestino(t.deps, destino(), 'quote.created', {});
    erro.mockRestore();

    expect(r.status).toBe('success');
    expect(t.enviados).toHaveLength(1);
  });

  it('resposta e payload entram truncados no log, não no envio', async () => {
    const t = montar([ok(200, 'z'.repeat(9000))]);
    await entregarParaDestino(t.deps, destino(), 'quote.created', { grande: 'g'.repeat(LOG_PAYLOAD_MAX_CHARS) });

    expect(em(t.logs, 0).response_body?.length).toBeLessThan(LOG_RESPONSE_MAX_CHARS + 20);
    expect(em(t.logs, 0).payload).toMatchObject({ truncado: true });
    expect(JSON.parse(em(t.enviados, 0).body).data.grande.length).toBe(LOG_PAYLOAD_MAX_CHARS);
  });
});

describe('despacharParaDestinos', () => {
  it('entrega a todos os destinos ativos inscritos no evento', async () => {
    const t = montar([ok()]);
    const leitura = { ativosDoEvento: vi.fn().mockResolvedValue([destino({ id: 'a', max_retries: 0 }), destino({ id: 'b', max_retries: 0 })]) };
    const r = await despacharParaDestinos(t.deps, leitura, 'order.created', { n: 1 });

    expect(leitura.ativosDoEvento).toHaveBeenCalledWith('order.created');
    expect(r.map((x) => [x.webhook_id, x.status])).toEqual([['a', 'success'], ['b', 'success']]);
  });

  it('erro ao ler os destinos devolve lista vazia sem propagar', async () => {
    const t = montar([ok()]);
    const erro = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const r = await despacharParaDestinos(t.deps, { ativosDoEvento: async () => { throw new Error('rls'); } }, 'order.created', {});
    erro.mockRestore();
    expect(r).toEqual([]);
  });

  it('um destino que explode não derruba os outros', async () => {
    const t = montar([ok()]);
    const original = t.deps.resolverAssinatura;
    t.deps.resolverAssinatura = async (ref) => {
      if (ref === 'QUEBRA') throw new Error('vault fora');
      return original(ref);
    };
    const leitura = { ativosDoEvento: async () => [destino({ id: 'ruim', secret_ref: 'QUEBRA' }), destino({ id: 'bom', max_retries: 0 })] };
    const r = await despacharParaDestinos(t.deps, leitura, 'order.created', {});

    expect(r.find((x) => x.webhook_id === 'ruim')).toMatchObject({ status: 'failed', error: 'vault fora' });
    expect(r.find((x) => x.webhook_id === 'bom')?.status).toBe('success');
  });
});
