import { describe, expect, it } from 'vitest';
import {
  MSG_REDEFINICAO_ENVIADA,
  REDIRECT_REDEFINICAO_SENHA,
  baseUrlDeRedefinicao,
  podeSolicitarRedefinicao,
} from '@/lib/security/senha';

describe('DOC-14 — redefinicao de senha', () => {
  it('monta a URL de retorno sem barra dupla e sem barra sobrando', () => {
    expect(baseUrlDeRedefinicao('https://app.example.com')).toBe(
      `https://app.example.com${REDIRECT_REDEFINICAO_SENHA}`,
    );
    expect(baseUrlDeRedefinicao('https://app.example.com/')).toBe(
      `https://app.example.com${REDIRECT_REDEFINICAO_SENHA}`,
    );
  });

  it('nao pede o link sem e-mail valido', () => {
    expect(podeSolicitarRedefinicao(null)).toBe(false);
    expect(podeSolicitarRedefinicao('')).toBe(false);
    expect(podeSolicitarRedefinicao('semarroba')).toBe(false);
    expect(podeSolicitarRedefinicao('pessoa@promo.com')).toBe(true);
  });

  it('a mensagem nao revela se o e-mail existe', () => {
    expect(MSG_REDEFINICAO_ENVIADA.toLowerCase()).toContain('se este e-mail estiver cadastrado');
  });
});
