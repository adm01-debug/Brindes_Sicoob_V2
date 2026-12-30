import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { useSystemFeature } from "@/contexts/SystemFeaturesContext";
import {
  READONLY_FILE,
  READONLY_OFF,
  escritaBloqueada,
  fromFilePayload,
  resolveReadonlyMode,
  type ReadonlyModeState,
} from "@/lib/readonly-mode";

interface ReadonlyModeContextValue extends ReadonlyModeState {
  /** `true` quando ESTE usuário não pode gravar agora. */
  escritaBloqueada: boolean;
}

const ReadonlyModeContext = createContext<ReadonlyModeContextValue>({
  ...READONLY_OFF,
  escritaBloqueada: false,
});

/**
 * Lê `public/maintenance.json` do próprio bundle. 404 ou JSON inválido
 * significam "não ligado" — nunca manutenção.
 */
async function lerArquivoManutencao(): Promise<ReadonlyModeState> {
  try {
    const resposta = await fetch(`${READONLY_FILE}?t=${Date.now()}`, { cache: "no-store" });
    if (!resposta.ok) return READONLY_OFF;
    return fromFilePayload(await resposta.json());
  } catch {
    return READONLY_OFF;
  }
}

export function ReadonlyModeProvider({ children }: { children: ReactNode }) {
  const { isDev } = useAuth();
  const flagLigada = useSystemFeature("feature_readonly_mode");

  // O arquivo vale mesmo com o banco fora do ar, então é buscado à parte da
  // flag (que depende de `system_settings` responder).
  const { data: arquivo = READONLY_OFF } = useQuery({
    queryKey: ["readonly-mode-file"],
    queryFn: lerArquivoManutencao,
    staleTime: 1000 * 60,
    refetchInterval: 1000 * 60 * 5,
    retry: 0,
    enabled: import.meta.env.PROD,
  });

  const value = useMemo<ReadonlyModeContextValue>(() => {
    const estado = resolveReadonlyMode(flagLigada, arquivo);
    return {
      ...estado,
      escritaBloqueada: escritaBloqueada(estado, isDev ? "dev" : null),
    };
  }, [flagLigada, arquivo, isDev]);

  return (
    <ReadonlyModeContext.Provider value={value}>
      {children}
    </ReadonlyModeContext.Provider>
  );
}

export function useReadonlyMode(): ReadonlyModeContextValue {
  return useContext(ReadonlyModeContext);
}
