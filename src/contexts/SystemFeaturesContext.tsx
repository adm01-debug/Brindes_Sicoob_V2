import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  defaultFeatureState,
  resolveFeatureState,
  type SystemFeatureKey,
  type SystemFeatureState,
} from "@/lib/system-features";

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

/** Atalho para um flag só: `const carrinhoLigado = useSystemFeature("feature_cart_system")`. */
export function useSystemFeature(key: SystemFeatureKey): boolean {
  return useSystemFeatures().isEnabled(key);
}
