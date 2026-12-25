import { describe, expect, it, vi } from 'vitest';

// Prova ponta a ponta: o SDK de verdade, com a configuração de verdade; o que
// sairia pela rede é interceptado e conferido.
describe('Sentry: o que sai do navegador', () => {
  it('envia o erro e o desempenho sem dado de pessoa e sem gravação de tela', async () => {
    const enviados: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: unknown, opcoes?: { body?: unknown }) => {
        const corpo = opcoes?.body;
        enviados.push(typeof corpo === 'string' ? corpo : new TextDecoder().decode(corpo as never));
        return new Response('{}', { status: 200 });
      }),
    );
    vi.stubEnv('VITE_SENTRY_DSN', 'https://0000000000000000000000000000dead@o1.ingest.example/1');
    vi.stubEnv('PROD', true); // liga a medição de desempenho
    vi.spyOn(Math, 'random').mockReturnValue(0); // força a amostragem
    window.history.pushState({}, '', '/proposta/segredotoken?nome=segredoquery');
    const botao = document.createElement('button');
    botao.setAttribute('aria-label', 'Excluir segredorotulo');
    document.body.appendChild(botao);

    const { captureException, setSentryUser } = await import('./sentry');
    setSentryUser({ id: 'u-1', email: 'segredo@exemplo.com' });
    const Sentry = await import('@sentry/react');
    await vi.waitFor(() => expect(Sentry.getClient()).toBeDefined());
    botao.click();
    // eslint-disable-next-line no-console -- prova que o console não vira trilha
    console.warn('segredoconsole');
    Sentry.startSpan(
      {
        name: 'GET /rest/v1/x?nome=ilike.segredospan',
        op: 'http.client',
        forceTransaction: true,
        attributes: { 'url.full': 'https://p.co/rest/v1/x?nome=segredoatributo' },
      },
      () => undefined,
    );
    captureException(new Error('falha de segredo2@exemplo.com'), { cpf: '123.456.789-09' });
    await Sentry.flush(3000);

    const tudo = enviados.join('\n');
    expect(tudo).toContain('falha de [email]');
    expect(tudo).toContain('"type":"transaction"');
    expect(tudo).toContain('GET /rest/v1/x');
    expect(tudo).not.toContain('segredo');
    expect(tudo).not.toContain('123.456.789-09');
    expect(tudo).not.toContain('replay_');
    expect(tudo).not.toContain('ip_address');
    await Sentry.close(1000);
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
});
