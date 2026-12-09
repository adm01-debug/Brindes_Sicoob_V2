import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  MANUAL_SEND_BUDGET,
  buildManualIdempotencyScope,
  buildManualSentPatch,
  executeManualSend,
  parseManualSendReportId,
  type ManualSendDependencies,
  type ManualSendReport,
} from '../../supabase/functions/process-scheduled-reports/manual-send';

const REPORT_ID = '3f0c1d2e-4a5b-4c6d-8e7f-0123456789ab';
const DONO = 'user-dono';
const CORS = { 'Access-Control-Allow-Origin': 'https://exemplo.invalid' };

const relatorio = (extra: Partial<ManualSendReport> = {}): ManualSendReport => ({
  id: REPORT_ID,
  user_id: DONO,
  email_to: 'dono@exemplo.invalid',
  is_active: true,
  ...extra,
});

function deps(over: Partial<ManualSendDependencies<ManualSendReport>> = {}) {
  const base: ManualSendDependencies<ManualSendReport> = {
    userId: DONO,
    loadOwnReport: vi.fn(async () => relatorio()),
    limitRate: vi.fn(async () => null),
    deliver: vi.fn(async (r) => ({ id: r.id, status: 'sent' })),
  };
  return { ...base, ...over };
}

const lerJson = async (res: Response) => ({ status: res.status, body: await res.json() });

describe('executeManualSend (Enviar agora)', () => {
  it('dono envia o proprio agendamento: 200 e entrega acionada uma vez', async () => {
    const d = deps();
    const res = await executeManualSend({ report_id: REPORT_ID }, d, CORS);
    expect(await lerJson(res)).toEqual({ status: 200, body: { id: REPORT_ID, status: 'sent' } });
    expect(d.deliver).toHaveBeenCalledTimes(1);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('https://exemplo.invalid');
  });

  it('agendamento de outro usuario: 404 e service_role nunca e acionado', async () => {
    const d = deps({ loadOwnReport: vi.fn(async () => relatorio({ user_id: 'outro-vendedor' })) });
    const res = await executeManualSend({ report_id: REPORT_ID }, d, CORS);
    expect(await lerJson(res)).toEqual({ status: 404, body: { error: 'agendamento_nao_encontrado' } });
    expect(d.limitRate).not.toHaveBeenCalled();
    expect(d.deliver).not.toHaveBeenCalled();
  });

  it('id inexistente (RLS nao devolve linha) responde igual ao alheio', async () => {
    const d = deps({ loadOwnReport: vi.fn(async () => null) });
    const res = await executeManualSend({ report_id: REPORT_ID }, d, CORS);
    expect(await lerJson(res)).toEqual({ status: 404, body: { error: 'agendamento_nao_encontrado' } });
    expect(d.deliver).not.toHaveBeenCalled();
  });

  it.each([undefined, null, {}, { report_id: 42 }, { report_id: 'nao-e-uuid' }, { report_id: '' }, 'texto'])(
    'corpo invalido %j: 400 sem consultar o banco',
    async (corpo) => {
      const d = deps();
      const res = await executeManualSend(corpo, d, CORS);
      expect(await lerJson(res)).toEqual({ status: 400, body: { error: 'report_id_invalido' } });
      expect(d.loadOwnReport).not.toHaveBeenCalled();
    },
  );

  it('agendamento pausado: 409, sem consumir o teto nem entregar', async () => {
    const d = deps({ loadOwnReport: vi.fn(async () => relatorio({ is_active: false })) });
    const res = await executeManualSend({ report_id: REPORT_ID }, d, CORS);
    expect(await lerJson(res)).toEqual({ status: 409, body: { error: 'agendamento_pausado' } });
    expect(d.limitRate).not.toHaveBeenCalled();
    expect(d.deliver).not.toHaveBeenCalled();
  });

  it('teto estourado: devolve a resposta 429 do limitador e nao entrega', async () => {
    const limitada = new Response('{"error":"rate_limit_exceeded"}', { status: 429 });
    const d = deps({ limitRate: vi.fn(async () => limitada) });
    const res = await executeManualSend({ report_id: REPORT_ID }, d, CORS);
    expect(res.status).toBe(429);
    expect(d.limitRate).toHaveBeenCalledWith(REPORT_ID);
    expect(d.deliver).not.toHaveBeenCalled();
  });

  it('sem provedor de e-mail: 503 com o codigo', async () => {
    const d = deps({ deliver: vi.fn(async (r) => ({ id: r.id, status: 'blocked', error: 'provedor_email_nao_configurado' })) });
    const res = await executeManualSend({ report_id: REPORT_ID }, d, CORS);
    expect(await lerJson(res)).toEqual({
      status: 503,
      body: { id: REPORT_ID, status: 'blocked', error: 'provedor_email_nao_configurado' },
    });
  });

  it('elegibilidade reprovada: 200 com status deactivated e o motivo', async () => {
    const d = deps({ deliver: vi.fn(async (r) => ({ id: r.id, status: 'deactivated', error: 'email_desatualizado' })) });
    const res = await executeManualSend({ report_id: REPORT_ID }, d, CORS);
    expect(await lerJson(res)).toEqual({
      status: 200,
      body: { id: REPORT_ID, status: 'deactivated', error: 'email_desatualizado' },
    });
  });

  it('falha na entrega: 500 erro_interno sem vazar detalhe', async () => {
    const d = deps({ deliver: vi.fn(async (r) => ({ id: r.id, status: 'error', error: 'erro_interno' })) });
    const res = await executeManualSend({ report_id: REPORT_ID }, d, CORS);
    expect(await lerJson(res)).toEqual({ status: 500, body: { error: 'erro_interno' } });
  });
});

describe('helpers do envio manual', () => {
  it('duplo clique no mesmo minuto usa a mesma chave de idempotencia; minuto seguinte, outra', () => {
    const t = new Date('2026-12-09T12:00:10.000Z');
    const a = buildManualIdempotencyScope(REPORT_ID, t);
    expect(buildManualIdempotencyScope(REPORT_ID, new Date('2026-12-09T12:00:55.000Z'))).toBe(a);
    expect(buildManualIdempotencyScope(REPORT_ID, new Date('2026-12-09T12:01:05.000Z'))).not.toBe(a);
    expect(a.startsWith('scheduled-report-manual:')).toBe(true);
  });

  it('o envio manual atualiza last_sent_at e NAO toca next_run_at', () => {
    const patch = buildManualSentPatch('2026-12-09T12:00:00.000Z');
    expect(patch).toEqual({ last_sent_at: '2026-12-09T12:00:00.000Z', updated_at: '2026-12-09T12:00:00.000Z' });
    expect(patch).not.toHaveProperty('next_run_at');
  });

  it('parseManualSendReportId aceita so UUID', () => {
    expect(parseManualSendReportId({ report_id: REPORT_ID })).toBe(REPORT_ID);
    expect(parseManualSendReportId({ report_id: `${REPORT_ID}x` })).toBeNull();
  });

  it('teto manual limita a 3 envios por 5 minutos por agendamento', () => {
    expect(MANUAL_SEND_BUDGET).toEqual({ maxRequests: 3, windowSeconds: 300, blockSeconds: 300 });
  });
});

describe('index.ts da edge: ordem das barreiras', () => {
  const fonte = readFileSync(resolve(process.cwd(), 'supabase/functions/process-scheduled-reports/index.ts'), 'utf8');

  it('preflight responde antes do limitador, que agora vale para os demais metodos', () => {
    const options = fonte.indexOf('req.method === "OPTIONS"');
    const retornoOptions = fonte.indexOf('return new Response("ok"', options);
    const guard = fonte.indexOf('guardPublicEndpoint(req, "process-scheduled-reports"');
    expect(options).toBeGreaterThan(-1);
    expect(retornoOptions).toBeGreaterThan(options);
    expect(guard).toBeGreaterThan(retornoOptions);
  });

  it('caminho do usuario autentica (JWT) antes de qualquer service_role e nao cria cliente proprio', () => {
    const inicio = fonte.indexOf('if (!req.headers.has("x-sicoob-internal-secret"))');
    const manual = fonte.slice(inicio, fonte.indexOf('requireInternalService(req)'));
    expect(manual.indexOf('authorize(req)')).toBeGreaterThan(-1);
    expect(manual.indexOf('executeManualSend')).toBeGreaterThan(manual.indexOf('authorize(req)'));
    expect(manual).not.toContain('createClient(');
    // A leitura da posse usa o cliente do usuario (RLS); o admin so entra em deliver.
    expect(manual).toMatch(/loadOwnReport[\s\S]*auth\.supabaseUser/);
    expect(manual.indexOf('auth.supabaseAdmin')).toBeGreaterThan(manual.indexOf('deliver:'));
  });

  it('lote por segredo interno continua exigindo o segredo antes do service_role', () => {
    expect(fonte.indexOf('requireInternalService(req)')).toBeLessThan(fonte.indexOf('createClient('));
  });
});
