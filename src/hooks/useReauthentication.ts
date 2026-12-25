/**
 * DOC-14 — `useReauthentication` pede a senha de novo antes de ação sensível.
 *
 * Uso: `const confirmar = useReauthentication();` e, no handler,
 * `if (!(await confirmar(pessoa.email))) return;`. Devolve `true` quando a ação
 * pode seguir — ou porque a janela de prova ainda vale, ou porque a senha foi
 * conferida agora pelo Supabase.
 */
import { useCallback, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import {
  ESTADO_INICIAL,
  registrarCancelamento,
  registrarFalha,
  registrarSucesso,
  segundosDeBloqueio,
  type EstadoReautenticacao,
} from '@/lib/security/reauth';

export interface PedidoDeReautenticacao {
  email: string;
  /** Presente só quando o pedido é bloquear por tentativas. */
  segundosBloqueado?: number;
}

export type Reautenticar = (email: string) => Promise<boolean>;

export function useReauthentication(): Reautenticar {
  const estado = useRef<EstadoReautenticacao>(ESTADO_INICIAL);
  const [pedido, setPedido] = useState<PedidoDeReautenticacao | null>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);

  const concluir = useCallback((ok: boolean) => {
    resolver.current?.(ok);
    resolver.current = null;
    setPedido(null);
  }, []);

  const reautenticar = useCallback<Reautenticar>(
    (email) =>
      new Promise<boolean>((resolve) => {
        const agora = Date.now();
        if (estado.current.validoAte > agora) {
          resolve(true);
          return;
        }
        const bloqueio = segundosDeBloqueio(estado.current, agora);
        resolver.current = resolve;
        setPedido(bloqueio > 0 ? { email, segundosBloqueado: bloqueio } : { email });
      }),
    [],
  );

  const expor = Object.assign(reautenticar, {
    pedido,
    cancelar: () => {
      estado.current = registrarCancelamento(estado.current);
      concluir(false);
    },
    confirmar: async (senha: string) => {
      if (!pedido) return;
      const { error } = await supabase.auth.signInWithPassword({ email: pedido.email, password: senha });
      if (error) {
        estado.current = registrarFalha(estado.current, Date.now());
        throw error;
      }
      estado.current = registrarSucesso(Date.now());
      concluir(true);
    },
  });

  return expor as Reautenticar;
}
