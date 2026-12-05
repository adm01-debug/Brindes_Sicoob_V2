import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  esquecerChaveDeRascunho,
  lerOuCriarChaveDeRascunho,
} from '@/lib/quotes/expert-quote-draft-key';

let chamadas = 0;

/** UUID determinístico e distinto por chamada, para provar reaproveitamento. */
function uuidSequencial(): string {
  chamadas += 1;
  return `00000000-0000-4000-8000-00000000000${chamadas}`;
}

describe('chave de idempotência do rascunho do assistente', () => {
  beforeEach(() => {
    sessionStorage.clear();
    chamadas = 0;
    vi.spyOn(crypto, 'randomUUID').mockImplementation(
      uuidSequencial as unknown as typeof crypto.randomUUID,
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    sessionStorage.clear();
  });

  it('devolve a mesma chave ao salvar a mesma mensagem novamente', () => {
    const primeira = lerOuCriarChaveDeRascunho('msg-1');
    const segunda = lerOuCriarChaveDeRascunho('msg-1');

    expect(segunda).toBe(primeira);
    expect(chamadas).toBe(1);
  });

  it('sobrevive à remontagem do painel (estado recriado, sessão igual)', () => {
    const primeira = lerOuCriarChaveDeRascunho('msg-1');
    vi.restoreAllMocks();
    vi.spyOn(crypto, 'randomUUID').mockImplementation(
      uuidSequencial as unknown as typeof crypto.randomUUID,
    );

    expect(lerOuCriarChaveDeRascunho('msg-1')).toBe(primeira);
    expect(chamadas).toBe(1);
  });

  it('separa mensagens diferentes', () => {
    const a = lerOuCriarChaveDeRascunho('msg-1');
    const b = lerOuCriarChaveDeRascunho('msg-2');

    expect(a).not.toBe(b);
    expect(chamadas).toBe(2);
  });

  it('gera chave nova depois que o servidor confirmou a criação', () => {
    const primeira = lerOuCriarChaveDeRascunho('msg-1');
    esquecerChaveDeRascunho('msg-1');

    const segunda = lerOuCriarChaveDeRascunho('msg-1');
    expect(segunda).not.toBe(primeira);
    expect(chamadas).toBe(2);
  });

  it('continua funcionando sem sessionStorage disponível', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });

    expect(lerOuCriarChaveDeRascunho('msg-1')).toMatch(/^00000000-/);
    expect(() => esquecerChaveDeRascunho('msg-1')).not.toThrow();
  });
});
