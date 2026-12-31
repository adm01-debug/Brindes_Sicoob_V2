/**
 * DOC-14 — Reautenticação para ação sensível.
 *
 * O Supabase não oferece "peça a senha de novo": `signInWithPassword` com a
 * senha correta é a única prova que o servidor aceita. Este módulo guarda a
 * prova por tempo curto e limita tentativas, para a tela não virar um oráculo
 * de senha nem pedir a mesma senha três vezes no mesmo minuto.
 */

/** Quanto tempo a prova vale, contado da última vez que a pessoa digitou a senha. */
export const REAUTH_JANELA_MS = 5 * 60 * 1000;
/** Tentativas erradas antes de bloquear o pedido por alguns minutos. */
export const REAUTH_MAX_TENTATIVAS = 5;
/** Duração do bloqueio depois de esgotar as tentativas. */
export const REAUTH_BLOQUEIO_MS = 5 * 60 * 1000;

export type ResultadoReautenticacao =
  | { ok: true }
  | { ok: false; motivo: "senha_ausente" | "bloqueado"; restanteSegundos: number };

export interface EstadoReautenticacao {
  /** Momento (epoch ms) até quando a prova vale. 0 = sem prova. */
  validoAte: number;
  tentativas: number;
  bloqueadoAte: number;
}

export const ESTADO_INICIAL: EstadoReautenticacao = { validoAte: 0, tentativas: 0, bloqueadoAte: 0 };

export function provaValida(estado: EstadoReautenticacao, agora: number): boolean {
  return estado.validoAte > agora;
}

export function segundosDeBloqueio(estado: EstadoReautenticacao, agora: number): number {
  return estado.bloqueadoAte > agora ? Math.ceil((estado.bloqueadoAte - agora) / 1000) : 0;
}

/** A prova foi aceita: renova a janela e zera as tentativas. */
export function registrarSucesso(agora: number): EstadoReautenticacao {
  return { validoAte: agora + REAUTH_JANELA_MS, tentativas: 0, bloqueadoAte: 0 };
}

/** A prova foi recusada: conta a tentativa e, no limite, bloqueia. */
export function registrarFalha(estado: EstadoReautenticacao, agora: number): EstadoReautenticacao {
  const tentativas = estado.tentativas + 1;
  if (tentativas >= REAUTH_MAX_TENTATIVAS) {
    return { validoAte: 0, tentativas: 0, bloqueadoAte: agora + REAUTH_BLOQUEIO_MS };
  }
  return { validoAte: 0, tentativas, bloqueadoAte: 0 };
}

/** A pessoa fechou o diálogo: a janela anterior continua valendo se ainda não venceu. */
export function registrarCancelamento(estado: EstadoReautenticacao): EstadoReautenticacao {
  return { ...estado, tentativas: 0 };
}

/**
 * Decide se pede a senha antes de executar a ação.
 * Devolve `null` quando pode seguir direto.
 */
export function motivoDoPedido(
  estado: EstadoReautenticacao,
  senha: string | undefined,
  agora: number,
): ResultadoReautenticacao | null {
  const bloqueio = segundosDeBloqueio(estado, agora);
  if (bloqueio > 0) return { ok: false, motivo: "bloqueado", restanteSegundos: bloqueio };
  if (provaValida(estado, agora)) return null;
  if (!senha) return { ok: false, motivo: "senha_ausente", restanteSegundos: 0 };
  return null;
}
