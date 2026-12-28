import { useState, useEffect, type ReactNode } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Settings, 
  Package,
  Code2,
  RefreshCw,
  Mail,
  Wallet,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Lock } from "lucide-react";
import { SYSTEM_FEATURES, resolveFeatureState, type SystemFeatureKey } from "@/lib/system-features";

/**
 * ADM-19: a lista de flags vem de `SYSTEM_FEATURES` (fonte única usada pelo
 * app inteiro). Aqui só ficam o rótulo e o ícone de cada uma.
 */
const APRESENTACAO: Record<SystemFeatureKey, { label: string; icon: ReactNode }> = {
  feature_cart_system: { label: "Sistema de Carrinho (B2C/Legado)", icon: <Package className="h-4 w-4" /> },
  feature_marketing_newsletter: { label: "Captura de Newsletter", icon: <Mail className="h-4 w-4" /> },
  feature_budget_enforcement: { label: "Bloquear envio de orçamento sem verba", icon: <Wallet className="h-4 w-4" /> },
  feature_readonly_mode: { label: "Modo somente leitura (congela escrita)", icon: <Lock className="h-4 w-4" /> },
};

export function SystemFeatureToggles() {
  const { isDev } = useAuth();
  const [isLoading, setIsLoading] = useState(true);
  const [features, setFeatures] = useState<Record<string, boolean>>({});

  const fetchFeatures = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('system_settings')
        .select('key, value')
        .like('key', 'feature_%');
      
      if (error) throw error;

      // resolveFeatureState ignora valores fora do formato boolean (ex.: "false"
      // como string) e cai no default da flag, evitando ligar módulo por acidente.
      setFeatures(resolveFeatureState(data));
    } catch (error) {
      console.error("Error fetching features:", error);
      toast.error("Erro ao carregar flags do sistema");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isDev) fetchFeatures();
  }, [isDev]);

  const toggleFeature = async (key: SystemFeatureKey) => {
    const newValue = !features[key];
    
    // Optimistic update
    setFeatures(prev => ({ ...prev, [key]: newValue }));

    try {
      // `.select()` devolve as linhas afetadas. Sem isso, um UPDATE que não
      // encontra a chave volta sem erro e a tela dizia "atualizado" sem ter
      // gravado nada — era a cara do ADM-19 antes do seed. A linha é criada por
      // migration (20261201091000), nunca pelo cliente, para não furar o ledger.
      const { data: gravadas, error } = await supabase
        .from('system_settings')
        .update({ value: newValue })
        .eq('key', key)
        .select('key');

      if (error) throw error;
      if (!gravadas || gravadas.length === 0) {
        throw new Error(`A flag ${key} não existe em system_settings; aplique a migration de seed.`);
      }
      toast.success(`${key} atualizado`);
    } catch (error) {
      console.error("Error updating feature:", error);
      const motivo = error instanceof Error ? error.message : undefined;
      toast.error("Erro ao salvar alteração", motivo ? { description: motivo } : undefined);
      // Rollback
      setFeatures(prev => ({ ...prev, [key]: !newValue }));
    }
  };

  if (!isDev) return null;

  return (
    <Card className="border-border/50">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <div>
          <CardTitle className="text-base flex items-center gap-2">
            <Settings className="h-4 w-4 text-primary" />
            Configuração de Módulos (Feature Flags)
          </CardTitle>
          <CardDescription>Persistência no Banco de Dados (public.system_settings)</CardDescription>
        </div>
        <Button 
          variant="ghost" 
          size="icon" 
          onClick={fetchFeatures} 
          disabled={isLoading}
          className="h-8 w-8"
        >
          <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} />
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {SYSTEM_FEATURES.map((feature) => (
            <FeatureToggle
              key={feature.key}
              icon={APRESENTACAO[feature.key].icon}
              label={APRESENTACAO[feature.key].label}
              description={feature.description}
              alcance={descreverAlcance(feature)}
              enabled={!!features[feature.key]}
              onToggle={() => toggleFeature(feature.key)}
            />
          ))}
        </div>

        <div className="pt-4 border-t border-border/40">
          <div className="flex items-center justify-between p-3 rounded-lg bg-primary/5 border border-primary/10">
            <div className="flex items-center gap-3">
              <Code2 className="h-5 w-5 text-primary" />
              <div>
                <p className="text-xs font-bold uppercase tracking-tight">Higiene Técnica</p>
                <p className="text-[10px] text-muted-foreground italic">
                  Alterações refletem instantaneamente no banco de dados.
                </p>
              </div>
            </div>
            <Badge variant="outline" className="text-[9px] font-mono">LIVE_SYNC</Badge>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * FE-180: papel e rollout definidos no catálogo mudam quem recebe a feature.
 * Sem isso o admin ligava a flag e não sabia se metade da cooperativa ficaria
 * de fora — o alcance ficava invisível.
 */
function descreverAlcance(feature: (typeof SYSTEM_FEATURES)[number]): string | null {
  const partes: string[] = [];
  if (feature.allowedRoles && feature.allowedRoles.length > 0) {
    partes.push(`só ${feature.allowedRoles.join(', ')}`);
  }
  if (typeof feature.rolloutPercentage === 'number') {
    partes.push(`rollout ${feature.rolloutPercentage}% dos usuários`);
  }
  return partes.length > 0 ? partes.join(' · ') : null;
}

interface FeatureToggleProps {
  icon: ReactNode;
  label: string;
  description: string;
  alcance: string | null;
  enabled: boolean;
  onToggle: (enabled: boolean) => void;
}

function FeatureToggle({ icon, label, description, alcance, enabled, onToggle }: FeatureToggleProps) {
  return (
    <div className="flex items-start justify-between gap-4 p-3 rounded-xl border border-border/40 bg-muted/10 hover:bg-muted/20 transition-colors">
      <div className="flex gap-3">
        <div className={cn("p-2 rounded-lg bg-background border border-border/50", enabled ? "text-primary" : "text-muted-foreground opacity-50")}>
          {icon}
        </div>
        <div>
          <p className="text-xs font-bold">{label}</p>
          <p className="text-[10px] text-muted-foreground leading-tight mt-0.5">{description}</p>
          {alcance && (
            <p className="text-[10px] text-primary leading-tight mt-1">Alcance: {alcance}</p>
          )}
        </div>
      </div>
      <Switch checked={!!enabled} onCheckedChange={onToggle} />
    </div>
  );
}
