/**
 * MagicUpShareButton — abre o gerenciador do link público da imagem gerada.
 */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Link2 } from "lucide-react";
import { MagicUpShareDialog } from "./MagicUpShareDialog";

export function MagicUpShareButton({ generationId }: { readonly generationId: string | null }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="w-full gap-1.5"
        disabled={!generationId}
        onClick={() => setOpen(true)}
      >
        <Link2 className="h-3.5 w-3.5" /> Link público para o cliente
      </Button>
      {/* Montado só ao abrir: o diálogo consulta os links no banco e exige sessão. */}
      {open && (
        <MagicUpShareDialog generationId={generationId} open={open} onOpenChange={setOpen} />
      )}
    </>
  );
}
