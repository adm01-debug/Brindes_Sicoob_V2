import { useState } from "react";
import { Button } from "@/components/ui/button";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

interface SyncResultado {
  totalCompanies?: number;
  totalDeals?: number;
}

/**
 * EDG-10: a tela prometia "sincronização automática" mas nada chamava
 * `bitrix-sync`. Este botão dispara `sync_full` e diz o que voltou.
 */
export function BitrixSyncButton({ disabled }: { disabled: boolean }) {
  const [rodando, setRodando] = useState(false);

  async function sincronizar() {
    setRodando(true);
    try {
      const { data, error } = await supabase.functions.invoke("bitrix-sync", {
        body: { action: "sync_full", data: {} },
      });
      if (error) throw error;
      const r = (data ?? {}) as SyncResultado;
      toast.success(
        `Bitrix24 sincronizado: ${r.totalCompanies ?? 0} empresas e ${r.totalDeals ?? 0} negócios.`,
      );
    } catch (e) {
      toast.error(
        e instanceof Error ? `Falha ao sincronizar: ${e.message}` : "Falha ao sincronizar com o Bitrix24.",
      );
    } finally {
      setRodando(false);
    }
  }

  return (
    <Button
      size="sm"
      variant="outline"
      disabled={disabled || rodando}
      title={disabled ? "Configure o webhook URL antes de sincronizar" : "Importar empresas e negócios do portal"}
      onClick={() => void sincronizar()}
    >
      <RefreshCw className={`h-4 w-4 mr-2 ${rodando ? "animate-spin" : ""}`} />
      {rodando ? "Sincronizando…" : "Sincronizar agora"}
    </Button>
  );
}
