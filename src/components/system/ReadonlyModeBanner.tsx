import { ShieldAlert } from "lucide-react";
import { useReadonlyMode } from "@/contexts/ReadonlyModeContext";
import { maintenanceCopy } from "@/lib/readonly-mode";

/**
 * DOC-35: aviso fixo no topo de todas as telas internas enquanto a escrita
 * estiver suspensa. Sem ele o usuário só descobre no primeiro "Salvar" — e
 * conclui que o sistema está quebrado em vez de em manutenção.
 */
export function ReadonlyModeBanner() {
  const { active, source } = useReadonlyMode();
  if (!active) return null;

  const { title, body } = maintenanceCopy({ active, source, message: null });
  const { message } = useReadonlyMode();

  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-0 z-50 flex items-start gap-3 border-b border-warning/40 bg-warning/15 px-4 py-2 text-sm text-foreground"
    >
      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
      <div>
        <p className="font-semibold">{title}</p>
        <p className="text-muted-foreground">{message ?? body}</p>
      </div>
    </div>
  );
}
