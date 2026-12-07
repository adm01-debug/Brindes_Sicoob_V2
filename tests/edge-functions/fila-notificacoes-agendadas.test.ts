import { describe, it, expect } from 'vitest';
import {
  corpoEmail,
  ehCanalPush,
  linkSeguro,
  reservadaValida,
} from '../../supabase/functions/process-queue/contract';

const id = '11111111-1111-4111-8111-111111111111';
const token = '22222222-2222-4222-8222-222222222222';

const linha = {
  id,
  lease_token: token,
  channel: 'omnichannel',
  user_id: '33333333-3333-4333-8333-333333333333',
  payload: { title: 'Pedido aprovado', message: 'Seu pedido foi aprovado.' },
};

describe('fila de notificacoes agendadas (F-057)', () => {
  it('aceita a linha que send-notification grava', () => {
    const reservada = reservadaValida(linha);
    expect(reservada?.id).toBe(id);
    expect(reservada?.lease_token).toBe(token);
    expect(reservada?.user_id).toBe(linha.user_id);
  });

  it('recusa linha sem lease: sem token nao ha como confirmar sem risco de entrega dupla', () => {
    expect(reservadaValida({ ...linha, lease_token: undefined })).toBeNull();
    expect(reservadaValida({ ...linha, lease_token: 'nao-e-uuid' })).toBeNull();
    expect(reservadaValida({ ...linha, id: null })).toBeNull();
  });

  it('recusa payload sem titulo ou mensagem em vez de entregar vazio', () => {
    expect(reservadaValida({ ...linha, payload: { message: 'x' } })).toBeNull();
    expect(reservadaValida({ ...linha, payload: { title: 'x' } })).toBeNull();
    expect(reservadaValida({ ...linha, payload: null })).toBeNull();
  });

  it('trata linha nula como fila vazia', () => {
    expect(reservadaValida(undefined)).toBeNull();
    expect(reservadaValida({})).toBeNull();
  });

  it('so considera push os canais explicitos', () => {
    expect(ehCanalPush('push')).toBe(true);
    expect(ehCanalPush('web_push')).toBe(true);
    expect(ehCanalPush('omnichannel')).toBe(false);
    expect(ehCanalPush('email')).toBe(false);
  });

  it('nao transforma javascript:/dados relativos em link clicavel', () => {
    expect(linkSeguro('javascript:alert(1)')).toBeNull();
    expect(linkSeguro('/pedidos/1')).toBeNull();
    expect(linkSeguro(undefined)).toBeNull();
    expect(linkSeguro('https://app.sicoob.com.br/pedidos/1')).toBe('https://app.sicoob.com.br/pedidos/1');
  });

  it('monta o e-mail com titulo, mensagem e link quando a URL e segura', () => {
    const html = corpoEmail({ title: 'Aviso', message: 'Linha 1\nLinha 2', action_url: 'https://x.test/a' });
    expect(html).toContain('Aviso');
    expect(html).toContain('Linha 1\nLinha 2');
    expect(html).toContain('href="https://x.test/a"');
    expect(corpoEmail({ title: 'Aviso', message: 'm', action_url: 'javascript:x' })).not.toContain('href');
  });
});
