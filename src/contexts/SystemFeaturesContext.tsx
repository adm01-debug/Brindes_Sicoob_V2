import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  defaultFeatureState,
  resolveFeatureAccess,
  resolveFeatureState,
  type SystemFeatureKey,
  type SystemFeatureState,
} from "@/lib/system-features";
import { useAuth } from "@/contexts/AuthContext";

interface SystemFeaturesContextValue {
  features: SystemFeatureState;
  isLoading: boolean;
  /** `true` só quando o banco respondeu `true`; enquanto carrega usa o default. */
  isEnabled: (key: SystemFeatureKey) => boolean;
}

const SystemFeaturesContext = createContext<SystemFeaturesContextValue>({
  features: defaultFeatureState(),
  isLoading: false,
  isEnabled: (key) => defaultFeatureState()[key],
});

export function SystemFeaturesProvider({ children }: { children: ReactNode }) {
  const { data, isLoading } = useQuery({
    queryKey: ["system-feature-flags"],
    queryFn: async () => {
      const { data: linhas, error } = await supabase
        .from("system_settings")
        .select("key, value")
        .like("key", "feature_%");
      if (error) throw error;
      return resolveFeatureState(linhas as Array<{ key: string; value: unknown }>);
    },
    // Flags mudam quando o dev/Direx bate num switch: 5 min evita ler o banco
    // a cada navegação sem deixar uma decisão defasada por muito tempo.
    staleTime: 1000 * 60 * 5,
    retry: 1,
  });

  const value = useMemo<SystemFeaturesContextValue>(() => {
    const features = data ?? defaultFeatureState();
    return {
      features,
      isLoading,
      isEnabled: (key) => features[key],
    };
  }, [data, isLoading]);

  return (
    <SystemFeaturesContext.Provider value={value}>
      {children}
    </SystemFeaturesContext.Provider>
  );
}

export function useSystemFeatures(): SystemFeaturesContextValue {
  return useContext(SystemFeaturesContext);
}

/**
 * Atalho para um flag só: `const carrinhoLigado = useSystemFeature("feature_cart_system")`.
 *
 * Aplica papel e rollout do catálogo (FE-180). Antes só o valor do banco era
 * considerado, então uma flag restrita a papéis ficava aberta para todos.
 */
export function useSystemFeature(key: SystemFeatureKey): boolean {
  const { features } = useSystemFeatures();
  const { role, rolesRaw, user } = useAuth();
  return resolveFeatureAccess(key, features, {
    role: role ?? rolesRaw?.[0] ?? null,
    userId: user?.id ?? null,
  });
}
