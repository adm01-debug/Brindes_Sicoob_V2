import { describe, expect, it, vi } from 'vitest';
import {
  DUPLICATE_RECEIPT,
  resolveReportSender,
  sendScheduledReportEmail,
} from '../../supabase/functions/_shared/scheduled-report-email';

const input = {
  apiKey: 're_test_key',
  to: 'compras@example.com',
  subject: 'Relatório semanal',
  html: '<p>Relatório</p>',
  idempotencyKey: 'scheduled-report:report-1:2026-10-30T08:00:00.000Z',
};

describe('sendScheduledReportEmail', () => {
  it('falha sem chave do provedor e não avança o agendamento', async () => {
    const recordSent = vi.fn();
    const fetcher = vi.fn();

    await expect(sendScheduledReportEmail({ ...input, apiKey: undefined, fetcher }, recordSent))
      .rejects.toThrow('RESEND_API_KEY não configurada');

    expect(fetcher).not.toHaveBeenCalled();
    expect(recordSent).not.toHaveBeenCalled();
  });

  it.each([429, 500, 503])('não avança o agendamento quando Resend responde HTTP %s', async (status) => {
    const recordSent = vi.fn();
    const fetcher = vi.fn().mockResolvedValue(new Response('falha', { status }));

    await expect(sendScheduledReportEmail({ ...input, fetcher }, recordSent))
      .rejects.toThrow(`HTTP ${status}`);

    expect(recordSent).not.toHaveBeenCalled();
  });

  it('confirma o ciclo quando o provedor responde 409 para a chave do ciclo', async () => {
    const recordSent = vi.fn();
    const fetcher = vi.fn().mockResolvedValue(new Response('duplicado', { status: 409 }));

    const receipt = await sendScheduledReportEmail({ ...input, fetcher }, recordSent);

    expect(receipt).toBe(DUPLICATE_RECEIPT);
    expect(recordSent).toHaveBeenCalledWith(DUPLICATE_RECEIPT);
  });
  it('não confirma o ciclo quando o 409 é de requisição concorrente', async () => {
    const recordSent = vi.fn();
    const fetcher = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          statusCode: 409,
          name: 'concurrent_idempotent_requests',
          message: 'Too many requests with the same idempotency key are in flight.',
        }),
        { status: 409 },
      ),
    );

    await expect(sendScheduledReportEmail({ ...input, fetcher }, recordSent))
      .rejects.toThrow('concorrente');

    expect(recordSent).not.toHaveBeenCalled();
  });

  it('confirma o ciclo quando o 409 é de chave reusada com outro corpo', async () => {
    const recordSent = vi.fn();
    const fetcher = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          statusCode: 409,
          name: 'invalid_idempotent_request',
          message: 'Same idempotency key used with a different request payload.',
        }),
        { status: 409 },
      ),
    );

    await expect(sendScheduledReportEmail({ ...input, fetcher }, recordSent))
      .resolves.toBe(DUPLICATE_RECEIPT);

    expect(recordSent).toHaveBeenCalledWith(DUPLICATE_RECEIPT);
  });

  it('não avança o agendamento sem recibo válido, mesmo com HTTP 2xx', async () => {
    const recordSent = vi.fn();
    const fetcher = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: 'aceito sem id' }), { status: 200 }),
    );

    await expect(sendScheduledReportEmail({ ...input, fetcher }, recordSent))
      .rejects.toThrow('não retornou o identificador');

    expect(recordSent).not.toHaveBeenCalled();
  });

  it('confirma e avança apenas após receber o recibo, usando chave idempotente estável', async () => {
    const order: string[] = [];
    const recordSent = vi.fn(async (emailId: string) => {
      order.push(`record:${emailId}`);
    });
    const fetcher = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      order.push('provider');
      expect(new Headers(init?.headers).get('Idempotency-Key')).toBe(input.idempotencyKey);
      expect(JSON.parse(String(init?.body))).toMatchObject({
        to: [input.to],
        subject: input.subject,
        html: input.html,
      });
      return new Response(JSON.stringify({ id: 'email_123' }), { status: 200 });
    });

    await expect(sendScheduledReportEmail({ ...input, fetcher }, recordSent)).resolves.toBe('email_123');

    expect(order).toEqual(['provider', 'record:email_123']);
    expect(recordSent).toHaveBeenCalledTimes(1);
  });

  it('não registra como enviado se a persistência do agendamento falhar', async () => {
    const recordSent = vi.fn().mockRejectedValue(new Error('falha no banco'));
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: 'email_123' }), { status: 200 }));

    await expect(sendScheduledReportEmail({ ...input, fetcher }, recordSent))
      .rejects.toThrow('falha no banco');

    expect(recordSent).toHaveBeenCalledWith('email_123');
  });

  it('rejeita chave de idempotência ausente ou acima do limite do provedor', async () => {
    const fetcher = vi.fn();

    await expect(sendScheduledReportEmail({ ...input, idempotencyKey: '', fetcher }, vi.fn()))
      .rejects.toThrow('Chave de idempotência');
    await expect(sendScheduledReportEmail({ ...input, idempotencyKey: 'x'.repeat(257), fetcher }, vi.fn()))
      .rejects.toThrow('Chave de idempotência');
    expect(fetcher).not.toHaveBeenCalled();
  });
});

describe('resolveReportSender', () => {
  it('usa o remetente configurado quando o domínio verificado é informado', () => {
    expect(resolveReportSender('Sicoob Brindes <relatorios@sicoob.com.br>'))
      .toBe('Sicoob Brindes <relatorios@sicoob.com.br>');
    expect(resolveReportSender('  relatorios@sicoob.com.br  ')).toBe('relatorios@sicoob.com.br');
  });

  it('mantém o remetente anterior quando a variável não está definida', () => {
    expect(resolveReportSender(undefined)).toBe('Promo Gifts <noreply@promogifts.com.br>');
    expect(resolveReportSender('   ')).toBe('Promo Gifts <noreply@promogifts.com.br>');
  });

  it('ignora valor inválido em vez de derrubar o envio do lote', () => {
    expect(resolveReportSender('Relatórios')).toBe('Promo Gifts <noreply@promogifts.com.br>');
    expect(resolveReportSender('a@b.com\r\nbcc: outro@example.com'))
      .toBe('Promo Gifts <noreply@promogifts.com.br>');
  });

  it('envia o e-mail com o remetente resolvido pela variável de ambiente', async () => {
    const { env } = await import('node:process');
    const previous = env.SCHEDULED_REPORT_FROM;
    env.SCHEDULED_REPORT_FROM = 'Sicoob Brindes <relatorios@sicoob.com.br>';
    const fetcher = vi.fn().mockResolvedValue(new Response('{"id":"e1"}', { status: 200 }));
    try {
      await sendScheduledReportEmail({ ...input, fetcher }, vi.fn());
      const body = JSON.parse(fetcher.mock.calls[0][1].body);
      expect(body.from).toBe('Sicoob Brindes <relatorios@sicoob.com.br>');
    } finally {
      if (previous === undefined) delete env.SCHEDULED_REPORT_FROM;
      else env.SCHEDULED_REPORT_FROM = previous;
    }
  });
});
