/**
 * ExportComparisonButton — Exporta comparação em PDF (A4 paisagem, cabeçalho white-label
 * quando há cliente selecionado) / PNG / CSV.
 */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Download, FileText, Image as ImageIcon, FileSpreadsheet, Loader2 } from "lucide-react";
import { toast } from "sonner";
import type { Product } from "@/hooks/useProducts";
import { exportWhitelabelComparisonPDF } from "@/lib/pdf/whitelabel-comparison";

interface Props {
  products: Product[];
  targetSelector?: string; // CSS selector for PNG capture
  formatCurrency: (v: number) => string;
  /** Cliente selecionado na comparação; habilita cabeçalho white-label no PDF. */
  clientId?: string | null;
}

export function ExportComparisonButton({
  products,
  targetSelector = "#compare-export-area",
  clientId = null,
}: Props) {
  const [busy, setBusy] = useState(false);

  const exportCSV = () => {
    const headers = ["SKU", "Nome", "Preço", "Qtd. mín.", "Estoque", "Cores", "Categoria"];
    const rows = products.map(p => [
      p.sku ?? "",
      p.name,
      p.price,
      p.minQuantity,
      p.stock,
      (p.colors?.length ?? 0),
      p.category?.name ?? "",
    ]);
    const csv = [headers, ...rows].map(r =>
      r.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")
    ).join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `comparacao-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("CSV exportado");
  };

  const exportPNG = async () => {
    setBusy(true);
    try {
      const html2canvas = (await import("html2canvas")).default;
      const el = document.querySelector(targetSelector) as HTMLElement | null;
      if (!el) { toast.error("Área não encontrada"); return; }
      const canvas = await html2canvas(el, { backgroundColor: "#ffffff", scale: 2, useCORS: true });
      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `comparacao-${new Date().toISOString().slice(0, 10)}.png`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success("PNG exportado");
      });
    } catch (e) {
      console.error(e);
      toast.error("Falha ao exportar PNG");
    } finally {
      setBusy(false);
    }
  };

  const exportPDF = async () => {
    setBusy(true);
    try {
      await exportWhitelabelComparisonPDF({ targetSelector, clientId });
      toast.success("PDF exportado");
    } catch (e) {
      console.error(e);
      toast.error(e instanceof Error ? e.message : "Falha ao exportar PDF");
    } finally {
      setBusy(false);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />}
          Exportar
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={exportPDF}>
          <FileText className="h-4 w-4 mr-2" /> PDF (paisagem)
        </DropdownMenuItem>
        <DropdownMenuItem onClick={exportPNG}>
          <ImageIcon className="h-4 w-4 mr-2" /> PNG (imagem)
        </DropdownMenuItem>
        <DropdownMenuItem onClick={exportCSV}>
          <FileSpreadsheet className="h-4 w-4 mr-2" /> CSV (planilha)
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
