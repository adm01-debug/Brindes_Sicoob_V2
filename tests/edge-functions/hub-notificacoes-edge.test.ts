/**
 * Hub de notificações nas edges: kill switch de canal (`notification_channels`)
 * e resolução de modelo (`notification_templates`), ambos com fallback.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CACHE_CANAIS_MS,
  canalAtivo,
  canalAtivoNoCatalogo,
  carregarCatalogoDeCanais,
  limparCacheDeCanais,
  type ClienteCanais,
} from '../../supabase/functions/_shared/notification-channel-catalog';
import {
  CACHE_MODELOS_MS,
  limparCacheDeModelos,
  resolverTextoNotificacao,
  type ClienteModelos,
  type ModeloSalvo,
} from '../../supabase/functions/_shared/notification-template';
import { processarFila, type RunnerDeps } from '../../supabase/functions/dispatch-notification-queue/queue-runner';

function clienteCanais(resposta: { data: unknown; error: { message: string } | null }) {
  const select = vi.fn(async () => resposta);
  const from = vi.fn(() => ({ select }));
  return { cliente: { from } as unknown as ClienteCanais, from, select };
}

beforeEach(() => {
  limparCacheDeCanais();
  limparCacheDeModelos();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('catálogo de canais', () => {
  it('linha ausente = ativo; só is_active=false desliga; NULL conta como ativo', () => {
    expect(canalAtivoNoCatalogo([], 'email')).toBe(true);
    expect(canalAtivoNoCatalogo([{ name: 'email', is_active: false }], 'email')).toBe(false);
    expect(canalAtivoNoCatalogo([{ name: 'email', is_active: false }], 'push')).toBe(true);
    expect(canalAtivoNoCatalogo([{ name: 'email', is_active: null }], 'email')).toBe(true);
    expect(canalAtivoNoCatalogo([{ name: 'email', is_active: true }], 'email')).toBe(true);
  });

  it('lê só name e is_active (config nunca sai do banco) e usa cache de 60 s', async () => {
    const { cliente, from, select } = clienteCanais({ data: [{ name: 'push', is_active: false }], error: null });
    expect(await canalAtivo(cliente, 'push', 1_000)).toBe(false);
    expect(await canalAtivo(cliente, 'email', 1_000 + CACHE_CANAIS_MS - 1)).toBe(true);
    expect(from).toHaveBeenCalledTimes(1);
    expect(select).toHaveBeenCalledWith('name, is_active');
    await canalAtivo(cliente, 'push', 1_000 + CACHE_CANAIS_MS + 1);
    expect(from).toHaveBeenCalledTimes(2);
  });

  it('catálogo fora do ar não cala ninguém: canal segue ativo e o erro é logado', async () => {
    const { cliente } = clienteCanais({ data: null, error: { message: 'timeout' } });
    expect(await canalAtivo(cliente, 'email')).toBe(true);
    expect(console.error).toHaveBeenCalled();
  });
});

function depsFake(extra: Partial<RunnerDeps> = {}) {
  const marcas: string[] = [];
  const logs: Array<Record<string, unknown>> = [];
  let noApp = 0;
  const deps: RunnerDeps = {
    buscarVencidas: async () => [{ id: 's1', user_id: 'u1', payload: { id: 'n1', title: 'T', message: 'M' } }],
    buscarDigests: async () => [],
    buscarPreferencias: async () => ({ email_enabled: true }),
    buscarEmail: async () => 'a@b.com',
    inserirNoApp: async () => {
      noApp++;
    },
    marcarAgendada: async (id, status) => {
      marcas.push(`${id}:${status}`);
    },
    marcarDigest: async () => undefined,
    logar: async (entrada) => {
      logs.push(entrada);
    },
    resendKey: 'chave',
    fetcher: (async () => new Response('{}', { status: 200 })) as typeof fetch,
    ...extra,
  };
  return { deps, marcas, logs, noApp: () => noApp };
}

describe('PLA-T047: destinatário desligado não recebe aviso', () => {
  it('inativo: nenhum canal sai, nada vai para o sino e a agendada é marcada como enviada', async () => {
    const fetcher = vi.fn(async () => new Response('{}', { status: 200 }));
    const { deps, logs, marcas, noApp } = depsFake({
      destinatarioAtivo: async () => false,
      fetcher: fetcher as unknown as typeof fetch,
    });
    await processarFila(deps);
    expect(fetcher).not.toHaveBeenCalled();
    expect(noApp()).toBe(0);
    expect(marcas).toEqual(['s1:sent']);
    expect(logs).toEqual([]);
  });

  it('ativo ou sem a dependência: entrega normal', async () => {
    for (const extra of [{ destinatarioAtivo: async () => true }, {}]) {
      const fetcher = vi.fn(async () => new Response('{}', { status: 200 }));
      const { deps, logs } = depsFake({ ...extra, fetcher: fetcher as unknown as typeof fetch });
      await processarFila(deps);
      expect(fetcher).toHaveBeenCalledTimes(1);
      expect(logs[0]).toMatchObject({ status: 'success' });
    }
  });

  it('a checagem vem antes do Não Perturbe e do kill switch: desligado não consulta canal', async () => {
    const canalAtivoFn = vi.fn(async () => true);
    const { deps, noApp } = depsFake({
      destinatarioAtivo: async () => false,
      canalAtivo: canalAtivoFn,
    });
    await processarFila(deps);
    expect(canalAtivoFn).not.toHaveBeenCalled();
    expect(noApp()).toBe(0);
  });
});

describe('dispatch-notification-queue com o kill switch', () => {
  it('canal e-mail desativado: não envia, registra skipped/canal_desativado e o sino segue', async () => {
    const fetcher = vi.fn(async () => new Response('{}', { status: 200 }));
    const { deps, logs, marcas, noApp } = depsFake({
      canalAtivo: async () => false,
      fetcher: fetcher as unknown as typeof fetch,
    });
    const resultado = await processarFila(deps);
    expect(fetcher).not.toHaveBeenCalled();
    expect(noApp()).toBe(1);
    expect(logs[0]).toMatchObject({ channel: 'email', status: 'skipped', motivo: 'canal_desativado' });
    expect(marcas).toEqual(['s1:sent']);
    expect(resultado.falhas).toBe(0);
  });

  it('canal ativo ou sem a dependência: comportamento anterior preservado', async () => {
    for (const extra of [{ canalAtivo: async () => true }, {}]) {
      const fetcher = vi.fn(async () => new Response('{}', { status: 200 }));
      const { deps, logs } = depsFake({ ...extra, fetcher: fetcher as unknown as typeof fetch });
      await processarFila(deps);
      expect(fetcher).toHaveBeenCalledTimes(1);
      expect(logs[0]).toMatchObject({ status: 'success' });
    }
  });

  it('preferência do usuário continua valendo antes do kill switch', async () => {
    const canalAtivoFn = vi.fn(async () => true);
    const { deps, logs } = depsFake({
      buscarPreferencias: async () => ({ email_enabled: false }),
      canalAtivo: canalAtivoFn,
    });
    await processarFila(deps);
    expect(canalAtivoFn).not.toHaveBeenCalled();
    expect(logs[0]).toMatchObject({ status: 'skipped', motivo: 'email desabilitado' });
  });
});

const CHAVE = { system: 'orcamentos', event_type: 'followup_sem_visualizacao', channel: 'app' } as const;
const VALORES = { numero_orcamento: 'ORC-9', cliente: 'Coop B' };
const PADRAO = {
  title: 'Orçamento ORC-9 sem visualização',
  message: 'Cliente Coop B ainda não abriu o link. Considere enviar follow-up.',
};

function clienteModelos(modelos: Partial<ModeloSalvo>[] | null, erro: { message: string } | null = null) {
  const select = vi.fn(async () => ({ data: modelos as ModeloSalvo[] | null, error: erro }));
  const from = vi.fn(() => ({ select }));
  return { cliente: { from } as unknown as ClienteModelos, from, select };
}

const modelo = (parcial: Partial<ModeloSalvo> = {}): Partial<ModeloSalvo> => ({
  ...CHAVE,
  title_template: 'Sem abrir: {{numero_orcamento}}',
  message_template: '{{cliente}} não viu o orçamento.',
  ...parcial,
});

describe('resolverTextoNotificacao', () => {
  it('sem modelo cadastrado, devolve o texto padrão idêntico ao do código antigo', async () => {
    const { cliente } = clienteModelos([]);
    expect(await resolverTextoNotificacao(cliente, CHAVE, VALORES)).toEqual({ ...PADRAO, origem: 'padrao' });
  });

  it('com modelo válido, renderiza o texto do admin', async () => {
    const { cliente, select } = clienteModelos([modelo()]);
    expect(await resolverTextoNotificacao(cliente, CHAVE, VALORES)).toEqual({
      title: 'Sem abrir: ORC-9',
      message: 'Coop B não viu o orçamento.',
      origem: 'modelo',
    });
    expect(select).toHaveBeenCalledWith('system, event_type, channel, title_template, message_template');
  });

  it('modelo de outro evento ou canal não é usado', async () => {
    const { cliente } = clienteModelos([modelo({ channel: 'email' }), modelo({ event_type: 'outro_evento' })]);
    expect((await resolverTextoNotificacao(cliente, CHAVE, VALORES)).origem).toBe('padrao');
  });

  it('modelo quebrado (variável desconhecida) cai no padrão e nunca impede a notificação', async () => {
    const { cliente } = clienteModelos([modelo({ title_template: 'Oi {{verba_pa}}' })]);
    expect(await resolverTextoNotificacao(cliente, CHAVE, VALORES)).toEqual({ ...PADRAO, origem: 'padrao' });
  });

  it('erro de leitura ou exceção do client cai no padrão', async () => {
    const comErro = clienteModelos(null, { message: 'rls' });
    expect((await resolverTextoNotificacao(comErro.cliente, CHAVE, VALORES)).origem).toBe('padrao');
    limparCacheDeModelos();
    const lanca = { from: () => { throw new Error('rede'); } } as unknown as ClienteModelos;
    expect((await resolverTextoNotificacao(lanca, CHAVE, VALORES)).origem).toBe('padrao');
  });

  it('cliente sem nome vira "?" como no código antigo e cache de 60 s evita nova leitura', async () => {
    const { cliente, from } = clienteModelos([]);
    const r = await resolverTextoNotificacao(cliente, CHAVE, { numero_orcamento: 'ORC-1' }, 5_000);
    expect(r.message).toContain('Cliente ? ainda');
    await resolverTextoNotificacao(cliente, CHAVE, VALORES, 5_000 + CACHE_MODELOS_MS - 1);
    expect(from).toHaveBeenCalledTimes(1);
  });

  it('canal sem suporte no evento usa o padrão sem consultar a tabela', async () => {
    const { cliente, from } = clienteModelos([modelo({ channel: 'email' })]);
    const r = await resolverTextoNotificacao(cliente, { ...CHAVE, channel: 'email' }, VALORES);
    expect(r.origem).toBe('padrao');
    expect(from).not.toHaveBeenCalled();
  });

  it('evento fora do catálogo é erro de programação e lança', async () => {
    const { cliente } = clienteModelos([]);
    await expect(
      resolverTextoNotificacao(cliente, { system: 'x', event_type: 'y', channel: 'app' }, {}),
    ).rejects.toThrow(/fora do catalogo/);
  });
});
