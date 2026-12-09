import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Plus, RefreshCw, Pencil } from "lucide-react";
import { BitrixDealDialog } from "./BitrixDealDialog";
import type { BitrixDealMode } from "./bitrixDealForm";
import { fetchBitrixSyncLogs, runFullBitrixSync, type BitrixSyncLog } from "@/services/bitrixSyncService";

function statusVariant(status: string): "success" | "destructive" | "secondary" {
  if (status === "completed" || status === "success") return "success";
  if (status === "error" || status === "failed") return "destructive";
  return "secondary";
}

function SyncLogList({ logs }: { logs: BitrixSyncLog[] }) {
  return (
    <ul className="divide-y text-xs">
      {logs.map((log) => (
        <li key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
          <span className="text-muted-foreground">{new Date(log.started_at).toLocaleString("pt-BR")}</span>
          <span>{log.clients_synced} clientes · {log.deals_synced} negócios</span>
          <Badge variant={statusVariant(log.status)} className="h-5">{log.status}</Badge>
        </li>
      ))}
    </ul>
  );
}

function SyncActions({ isRunning, onDeal, onSync }: {
  isRunning: boolean;
  onDeal: (mode: BitrixDealMode) => void;
  onSync: () => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => onDeal("create")}>
            <Plus className="mr-2 h-4 w-4" />Novo negócio
          </Button>
          <Button size="sm" variant="outline" onClick={() => onDeal("update")}>
            <Pencil className="mr-2 h-4 w-4" />Atualizar negócio
          </Button>
          <Button size="sm" onClick={onSync} disabled={isRunning}>
            {isRunning ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
            {isRunning ? "Sincronizando…" : "Sincronizar agora"}
          </Button>
        </div>
  );
}

/** EDG-10 — dispara a sincronização completa e mostra o histórico de execuções. */
export function BitrixSyncPanel() {
  const queryClient = useQueryClient();
  const [isRunning, setIsRunning] = useState(false);
  const [dealMode, setDealMode] = useState<BitrixDealMode | null>(null);
  const logsQuery = useQuery({
    queryKey: ["bitrix-sync-logs"],
    queryFn: () => fetchBitrixSyncLogs(10),
    refetchInterval: isRunning ? 5000 : false,
  });

  const runSync = async () => {
    setIsRunning(true);
    try {
      const result = await runFullBitrixSync();
      toast.success(`Sincronização concluída: ${result.totalCompanies ?? 0} empresas, ${result.totalDeals ?? 0} negócios.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Falha na sincronização do Bitrix24.");
    } finally {
      setIsRunning(false);
      await queryClient.invalidateQueries({ queryKey: ["bitrix-sync-logs"] });
    }
  };

  const logs = logsQuery.data?.logs ?? [];

  return (
    <div className="space-y-3 rounded-lg border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium">Sincronização de clientes e negócios</p>
          <p className="text-xs text-muted-foreground">Importa empresas e negócios do Bitrix24 para o espelho local.</p>
        </div>
        <SyncActions isRunning={isRunning} onDeal={setDealMode} onSync={() => void runSync()} />
      </div>
      {logsQuery.isError && <p className="text-xs text-destructive">Não foi possível carregar o histórico.</p>}
      {logs.length === 0 && !logsQuery.isLoading && (
        <p className="text-xs text-muted-foreground">Nenhuma sincronização executada até agora.</p>
      )}
      {logs.length > 0 && <SyncLogList logs={logs} />}
      <BitrixDealDialog
        mode={dealMode ?? "create"}
        open={dealMode !== null}
        onOpenChange={(open) => { if (!open) setDealMode(null); }}
      />
    </div>
  );
}