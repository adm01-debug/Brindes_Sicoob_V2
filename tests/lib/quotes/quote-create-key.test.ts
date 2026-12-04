import { beforeEach, describe, expect, it } from 'vitest';
import {
  esquecerChaveDeCriacao,
  lerOuCriarChaveDeCriacao,
} from '@/lib/quotes/quote-create-key';

describe('lerOuCriarChaveDeCriacao', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('devolve a mesma chave em chamadas seguidas do mesmo escopo', () => {
    const escopo = 'user-1:coop-1:pa-1';
    expect(lerOuCriarChaveDeCriacao(escopo)).toBe(lerOuCriarChaveDeCriacao(escopo));
  });

  it('mantem a chave quando o modulo e recarregado (remontagem da tela)', async () => {
    const escopo = 'user-1:coop-1:pa-1';
    const primeira = lerOuCriarChaveDeCriacao(escopo);

    // Simula a remontagem: estado em memoria do modulo some, storage nao.
    const recarregado = await import('@/lib/quotes/quote-create-key?reload=1');

    expect(recarregado.lerOuCriarChaveDeCriacao(escopo)).toBe(primeira);
  });

  it('separa chaves de escopos diferentes', () => {
    expect(lerOuCriarChaveDeCriacao('user-1:coop-1:pa-1')).not.toBe(
      lerOuCriarChaveDeCriacao('user-1:coop-1:pa-2'),
    );
  });

  it('esquece a chave depois da criacao confirmada', () => {
    const escopo = 'user-1:coop-1:pa-1';
    const primeira = lerOuCriarChaveDeCriacao(escopo);

    esquecerChaveDeCriacao(escopo);

    // Sem isto, o proximo orcamento do mesmo vendedor seria recusado pelo
    // servidor como repeticao e devolveria o anterior.
    expect(lerOuCriarChaveDeCriacao(escopo)).not.toBe(primeira);
  });

  it('sem escopo nao persiste: cada chamada gera uma chave nova', () => {
    const primeira = lerOuCriarChaveDeCriacao(null);
    expect(lerOuCriarChaveDeCriacao(null)).not.toBe(primeira);
    expect(sessionStorage.length).toBe(0);
  });
});