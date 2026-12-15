import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

/**
 * Enterprise-grade Excel (CSV) export with protection against massive datasets.
 */
export async function exportOrdersToExcel(orderIds: string[]) {
  if (orderIds.length > 5000) {
    toast.warning("Exportação de grande volume detectada. O processo pode levar alguns minutos.");
  }

  try {
    const { data, error } = await supabase
      // rls-allow: exportação por ids selecionados; RLS valida cada pedido
      .from("orders")
      .select("order_number, client_company, status, total, created_at")
      .in("id", orderIds);

    if (error) throw error;

    if (!data || data.length === 0) {
      toast.error("Nenhum dado encontrado para exportação.");
      return;
    }

    // Standard RFC4180 CSV Generation with proper escaping
    const headers = ["Número", "Cliente", "Status", "Total", "Data"];
    const rows = data.map(o => [
      o.order_number,
      `"${(o.client_company || '---').replace(/"/g, '""')}"`,
      o.status,
      o.total,
      new Date(o.created_at).toLocaleString('pt-BR')
    ]);

    const csvContent = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const blob = new Blob(["\ufeff" + csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    
    link.setAttribute("href", url);
    link.setAttribute("download", `pedidos_export_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    toast.success(`${data.length} pedidos exportados com sucesso!`);
  } catch (err) {
    console.error("Export error:", err);
    toast.error("Erro crítico ao exportar pedidos");
  }
}

export async function exportOrdersToPDF(orderIds: string[]) {
  if (!orderIds || orderIds.length === 0) {
    toast.error("Nenhum pedido selecionado para exportação.");
    return;
  }
  if (orderIds.length > 5000) {
    toast.warning("Exportação de grande volume detectada. O processo pode levar alguns minutos.");
  }

  try {
    const { data, error } = await supabase
      // rls-allow: exportação por ids selecionados; RLS valida cada pedido
      .from("orders")
      .select("order_number, client_company, seller_name, status, total, created_at")
      .in("id", orderIds);

    if (error) throw error;

    if (!data || data.length === 0) {
      toast.error("Nenhum dado encontrado para exportação.");
      return;
    }

    await exportToPDF(data, "pedidos_selecionados");
  } catch (err) {
    console.error("PDF export error:", err);
    toast.error("Erro crítico ao gerar o PDF dos pedidos");
  }
}

export const QUOTE_EXPORT_COLUMNS = ["Número", "Cliente", "Vendedor", "Status", "Valor Total", "Data de Criação"];

interface ExportRow {
  quote_number?: string | null;
  order_number?: string | null;
  client_company?: string | null;
  client_name?: string | null;
  seller_name?: string | null;
  status?: string | null;
  total?: number | null;
  created_at: string;
}

export async function exportToExcel(data: ExportRow[], filename: string) {
  if (data.length > 10000) {
    toast.error("Limite de exportação excedido (máximo 10.000 registros).");
    return;
  }

  try {
    const csvContent = [
      QUOTE_EXPORT_COLUMNS.join(","),
      ...data.map(item => [
        item.quote_number || item.order_number || "",
        `"${(item.client_company || item.client_name || "").replace(/"/g, '""')}"`,
        `"${(item.seller_name || "").replace(/"/g, '""')}"`,
        item.status,
        item.total || 0,
        new Date(item.created_at).toLocaleString('pt-BR')
      ].join(","))
    ].join("\n");

    const blob = new Blob(["\ufeff" + csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `${filename}_${new Date().getTime()}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Exportação concluída!");
  } catch (err) {
    console.error(err);
    toast.error("Erro na exportação");
  }
}

const getJsPDF = () => import("jspdf").then(m => m.jsPDF);
const getAutoTable = () => import("jspdf-autotable").then(m => m.default);

function formatPDFCell(value: unknown): string {
  if (value === null || value === undefined || value === "") return "";
  if (typeof value === "number") return value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return String(value);
}

/**
 * Real PDF generation (jsPDF + autoTable) for quotes and orders listings.
 * Kept tolerant of heterogeneous rows: the callers pass quotes, orders or order items.
 */
export async function exportToPDF(data: unknown[], filename: string) {
  if (!data || data.length === 0) {
    toast.error("Nenhum dado encontrado para exportação.");
    return;
  }
  if (data.length > 10000) {
    toast.error("Limite de exportação excedido (máximo 10.000 registros).");
    return;
  }

  toast.info("Geração de relatório PDF em andamento...", { id: "pdf-export" });

  try {
    const [JsPDF, autoTable] = await Promise.all([getJsPDF(), getAutoTable()]);

    const rows = data as Record<string, unknown>[];
    const hasItemColumns = rows.some(r => "product_name" in r || "product_sku" in r);

    const head: string[][] = hasItemColumns
      ? [["Produto", "SKU", "Qtd.", "Preço unit.", "Total"]]
      : [["Número", "Cliente", "Vendedor", "Status", "Valor Total", "Data"]];

    const body = rows.map(r => {
      if (hasItemColumns) {
        const quantity = typeof r.quantity === "number" ? r.quantity : 0;
        const unitPrice = typeof r.unit_price === "number" ? r.unit_price : 0;
        const total = typeof r.total === "number" ? r.total : quantity * unitPrice;
        return [
          formatPDFCell(r.product_name),
          formatPDFCell(r.product_sku),
          formatPDFCell(quantity),
          formatPDFCell(unitPrice),
          formatPDFCell(total),
        ];
      }
      const createdAt = r.created_at ? new Date(String(r.created_at)) : null;
      return [
        formatPDFCell(r.quote_number ?? r.order_number),
        formatPDFCell(r.client_company ?? r.client_name),
        formatPDFCell(r.seller_name),
        formatPDFCell(r.status),
        formatPDFCell(r.total),
        createdAt && !isNaN(createdAt.getTime()) ? createdAt.toLocaleString("pt-BR") : "",
      ];
    });

    const doc = new JsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const title = filename.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
    doc.setFontSize(14);
    doc.text(title, 14, 15);
    doc.setFontSize(9);
    doc.text(`Gerado em ${new Date().toLocaleString("pt-BR")} · ${rows.length} registro(s)`, 14, 21);

    autoTable(doc, {
      startY: 26,
      head,
      body,
      theme: "striped",
      headStyles: { fillColor: [88, 28, 135], textColor: 255, fontStyle: "bold", fontSize: 9 },
      bodyStyles: { fontSize: 8 },
      styles: { overflow: "linebreak", cellPadding: 1.5 },
    });

    doc.save(`${filename}_${Date.now()}.pdf`);
    toast.success("Relatório PDF gerado com sucesso.", { id: "pdf-export" });
  } catch (err) {
    console.error("PDF export error:", err);
    toast.error("Erro ao gerar o relatório PDF.", { id: "pdf-export" });
  }
}

export const ORDER_EXPORT_COLUMNS = ["Número", "Cliente", "Vendedor", "Status", "Valor Total", "Data de Criação"];
