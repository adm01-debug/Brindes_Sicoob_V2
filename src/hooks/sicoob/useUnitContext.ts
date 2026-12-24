import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  agruparPorCooperativa,
  lerContextoAtivo,
  listarVinculosDoUsuario,
  trocarContextoAtivo,
  type ContextoAtivo,
  type UnidadeVinculo,
} from "@/services/unitContextService";
import { useAuth } from "@/contexts/AuthContext";

export const UNIT_CONTEXT_KEY = ["sicoob", "unit-context"] as const;

export interface UnitContextState {
  vinculos: UnidadeVinculo[];
  grupos: ReturnType<typeof agruparPorCooperativa>;
  ativo: ContextoAtivo | null;
  /** O vinculo principal de profiles, usado quando nao ha contexto gravado. */
  padrao: ContextoAtivo | null;
  isLoading: boolean;
  error: Error | null;
  trocar: (cooperativaId: string, paId: string | null) => void;
  trocando: boolean;
  /** Mais de uma unidade: e quando o seletor faz sentido aparecer. */
  temMultiplasUnidades: boolean;
}

/** Troca de unidade + invalidacao do cache que depende do contexto. */
function useTrocaDeUnidade(userId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ cooperativaId: coop, paId: pa }: ContextoAtivo) =>
      trocarContextoAtivo(coop, pa),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: UNIT_CONTEXT_KEY });
      // O contexto ativo muda o que o RLS devolve em praticamente todas as
      // telas do Sicoob; recarregar tudo e mais barato do que cacar cada chave.
      await queryClient.invalidateQueries({ queryKey: ["sicoob"] });
      toast.success("Unidade ativa alterada.");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Nao foi possivel trocar de unidade.");
    },
    meta: { userId },
  });
}

/** Vinculo principal de profiles, usado quando o usuario ainda nao escolheu. */
function vinculoPrincipal(
  cooperativaId: string | null,
  paId: string | null | undefined,
): ContextoAtivo | null {
  if (cooperativaId === null) return null;
  return { cooperativaId, paId: paId ?? null };
}

export function useUnitContext(): UnitContextState {
  const { user, cooperativaId, paId } = useAuth();
  const habilitado = Boolean(user);

  const trocaMutation = useTrocaDeUnidade(user?.id);
  const vinculosQuery = useQuery({
    queryKey: [...UNIT_CONTEXT_KEY, "vinculos", user?.id],
    queryFn: listarVinculosDoUsuario,
    enabled: habilitado,
    staleTime: 5 * 60 * 1000,
  });

  const ativoQuery = useQuery({
    queryKey: [...UNIT_CONTEXT_KEY, "ativo", user?.id],
    queryFn: lerContextoAtivo,
    enabled: habilitado,
    staleTime: 60 * 1000,
  });

  const vinculos = vinculosQuery.data ?? [];
  const grupos = agruparPorCooperativa(vinculos);
  const padrao = vinculoPrincipal(cooperativaId, paId);

  return {
    vinculos,
    grupos,
    ativo: ativoQuery.data ?? null,
    padrao,
    isLoading: vinculosQuery.isLoading || ativoQuery.isLoading,
    error: (vinculosQuery.error ?? ativoQuery.error) as Error | null,
    trocar: (coop, pa) => trocaMutation.mutate({ cooperativaId: coop, paId: pa }),
    trocando: trocaMutation.isPending,
    temMultiplasUnidades: grupos.length > 1 || vinculos.length > 1,
  };
}
