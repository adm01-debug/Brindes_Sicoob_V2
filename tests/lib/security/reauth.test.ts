import { describe, expect, it } from 'vitest';
import {
  ESTADO_INICIAL,
  REAUTH_BLOQUEIO_MS,
  REAUTH_JANELA_MS,
  REAUTH_MAX_TENTATIVAS,
  motivoDoPedido,
  provaValida,
  registrarCancelamento,
  registrarFalha,
  registrarSucesso,
  segundosDeBloqueio,
} from '@/lib/security/reauth';

const T0 = 1_700_000_000_000;

describe('DOC-14 — reautenticacao', () => {
  it('sem prova, a acao sensivel exige a senha', () => {
    const pedido = motivoDoPedido(ESTADO_INICIAL, undefined, T0);
    expect(pedido).toEqual({ ok: false, motivo: 'senha_ausente', restanteSegundos: 0 });
  });

  it('senha correta abre a janela e a proxima acao passa direto', () => {
    const estado = registrarSucesso(T0);
    expect(provaValida(estado, T0 + REAUTH_JANELA_MS - 1)).toBe(true);
    expect(motivoDoPedido(estado, undefined, T0 + 1000)).toBeNull();
  });

  it('a janela vence e a senha volta a ser pedida', () => {
    const estado = registrarSucesso(T0);
    expect(provaValida(estado, T0 + REAUTH_JANELA_MS)).toBe(false);
    expect(motivoDoPedido(estado, undefined, T0 + REAUTH_JANELA_MS)).not.toBeNull();
  });

  it('senha errada nao abre janela', () => {
    const estado = registrarFalha(ESTADO_INICIAL, T0);
    expect(provaValida(estado, T0)).toBe(false);
    expect(estado.tentativas).toBe(1);
  });

  it('esgotar as tentativas bloqueia e informa os segundos restantes', () => {
    let estado = ESTADO_INICIAL;
    for (let i = 0; i < REAUTH_MAX_TENTATIVAS; i += 1) estado = registrarFalha(estado, T0);
    expect(segundosDeBloqueio(estado, T0)).toBe(REAUTH_BLOQUEIO_MS / 1000);
    expect(motivoDoPedido(estado, 'qualquer', T0 + 1000)).toEqual({
      ok: false,
      motivo: 'bloqueado',
      restanteSegundos: REAUTH_BLOQUEIO_MS / 1000 - 1,
    });
  });

  it('o bloqueio expira e a tentativa volta a ser aceita', () => {
    let estado = ESTADO_INICIAL;
    for (let i = 0; i < REAUTH_MAX_TENTATIVAS; i += 1) estado = registrarFalha(estado, T0);
    const depois = T0 + REAUTH_BLOQUEIO_MS + 1;
    expect(segundosDeBloqueio(estado, depois)).toBe(0);
    expect(motivoDoPedido(estado, 'senha', depois)).toBeNull();
  });

  it('sucesso zera tentativas e cancelar nao derruba a janela aberta', () => {
    let estado = registrarFalha(ESTADO_INICIAL, T0);
    estado = registrarSucesso(T0 + 10);
    expect(estado.tentativas).toBe(0);
    expect(registrarCancelamento(estado).validoAte).toBe(estado.validoAte);
  });
});
