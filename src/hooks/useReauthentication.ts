/**
 * DOC-14 — `useReauthentication` pede a senha de novo antes de ação sensível.
 *
 * Uso:
 *   const reauth = useReauthentication();
 *   const ok = await reauth.pedir(pessoa.email);
 *   if (!ok) return;               // seguiu ou cancelou
 *   ...ação sensível...
 *   <ReauthDialog {...reauth.dialogo} />
 *
 * Devolve `true` sem perguntar nada quando a janela de prova ainda vale
 * (5 minutos desde a última senha correta) — ninguém digita a senha três vezes
 * para trocar de aba.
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

export interface DialogoReauth {
  aberto: boolean;
  email: string;
  segundosBloqueado: number;
  cancelar: () => void;
  confirmar: (senha: string) => Promise<void>;
}

export interface Reauthentication {
  pedir: (email: string) => Promise<boolean>;
  dialogo: DialogoReauth;
}

export function useReauthentication(): Reauthentication {
  const estado = useRef<EstadoReautenticacao>(ESTADO_INICIAL);
  const resolver = useRef<((ok: boolean) => void) | null>(null);
  const [aberto, setAberto] = useState(false);
  const [email, setEmail] = useState('');
  const [segundosBloqueado, setSegundosBloqueado] = useState(0);

  const concluir = useCallback((ok: boolean) => {
    resolver.current?.(ok);
    resolver.current = null;
    setAberto(false);
  }, []);

  const pedir = useCallback(
    (emailDaPessoa: string) =>
      new Promise<boolean>((resolve) => {
        const agora = Date.now();
        if (estado.current.validoAte > agora) {
          resolve(true);
          return;
        }
        resolver.current = resolve;
        setEmail(emailDaPessoa);
        setSegundosBloqueado(segundosDeBloqueio(estado.current, agora));
        setAberto(true);
      }),
    [],
  );

  const cancelar = useCallback(() => {
    estado.current = registrarCancelamento(estado.current);
    concluir(false);
  }, [concluir]);

  const confirmar = useCallback(
    async (senha: string) => {
      const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
      if (error) {
        estado.current = registrarFalha(estado.current, Date.now());
        throw error;
      }
      estado.current = registrarSucesso(Date.now());
      concluir(true);
    },
    [email, concluir],
  );

  return {
    pedir,
    dialogo: { aberto, email, segundosBloqueado, cancelar, confirmar },
  };
}
