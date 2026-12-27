import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { toast } from "sonner";
import {
  DOSSIER_SOURCE_LABELS,
  loadOrderDossier,
  sourceList,
  type OrderDossier,
} from "@/services/sicoob/orderDossierService";
import { sicoobOrderService } from "@/services/sicoob/orderService";
import { ORDER_STATUS_CONFIG, type SicoobOrder, type SicoobOrderItem } from "@/types/sicoob/orders";
import type { OrderHistory } from "@/hooks/useSicoobOrderHistory";

interface ExportDossierOptions {
  orderData: SicoobOrder;
  orderItems: SicoobOrderItem[];
  /** Enviado pela tela; o dossiê relê a trilha do banco para saber quando ela falha. */
  orderHistory: OrderHistory[];
  orderTotal: number;
}

type AutoTableDocument = jsPDF & { lastAutoTable: { finalY: number } };

const lastTableY = (doc: jsPDF) => (doc as AutoTableDocument).lastAutoTable.finalY;
const currency = (value?: number | null) => Number(value || 0).toLocaleString("pt-BR", {
  style: "currency",
  currency: "BRL",
});

function commercialBreakdown(order: SicoobOrder): string[][] {
  if (order.pricing_formula_version !== "brl-v1") return [];
  return [
    ["Produtos", currency(order.merchandise_amount)],
    ["Personalizações", currency(order.personalization_amount)],
    ["Ajuste comercial", currency(order.negotiation_markup_amount)],
    ["Desconto", `- ${currency(order.discount_amount)}`],
    ["Frete", currency(order.shipping_amount)],
  ];
}

const PAGE_BOTTOM = 285;

/** Devolve `y`, ou o topo de uma página nova quando o bloco não couber. */
const fitY = (doc: jsPDF, y: number, height: number) => {
  if (y + height <= PAGE_BOTTOM) return y;
  doc.addPage();
  return 20;
};

function timelineRows({ events, failed, restricted }: OrderDossier): string[][] {
  return [
    ...failed.map((source) => ["---", DOSSIER_SOURCE_LABELS[source], "Não foi possível carregar", "---"]),
    ...restricted.map((source) => ["---", DOSSIER_SOURCE_LABELS[source], "Não incluído para o seu perfil", "---"]),
    ...events.map((event) => [
      new Date(event.at).toLocaleString("pt-BR"),
      DOSSIER_SOURCE_LABELS[event.source],
      event.detail ? `${event.title}\n${event.detail}` : event.title,
      event.actor || "---",
    ]),
  ];
}

function saveDossierPdf(
  { orderData, orderItems, orderTotal }: ExportDossierOptions,
  dossier: OrderDossier,
) {
  const doc = new jsPDF();
  const primaryColor = "#A2D45E";
  const darkColor = "#003641";

  // Header
  doc.setFillColor(darkColor);
  doc.rect(0, 0, 210, 40, "F");
  doc.setTextColor("#FFFFFF");
  doc.setFontSize(22);
  doc.text("DOSSIÊ OPERACIONAL DO PEDIDO", 105, 20, { align: "center" });
  doc.setFontSize(10);
  doc.text(`Relatório gerado no portal • ID: ${orderData.id}`, 105, 30, { align: "center" });

  // Order info
  doc.setTextColor(darkColor);
  doc.setFontSize(14);
  doc.text(`PEDIDO #${orderData.order_number}`, 14, 55);
  doc.setFontSize(10);
  doc.text(`Posto de Atendimento: ${orderData.pa?.nome || orderData.pa_id}`, 14, 62);
  doc.text(`Data de Emissão: ${new Date(orderData.created_at).toLocaleString("pt-BR")}`, 14, 67);
  doc.text(`Status Atual: ${ORDER_STATUS_CONFIG[orderData.status as keyof typeof ORDER_STATUS_CONFIG]?.label || orderData.status}`, 14, 72);

  if (dossier.quote) {
    const version = dossier.quote.version ? ` (versão ${dossier.quote.version})` : "";
    doc.text(`Proposta de Origem: ${dossier.quote.number}${version}`, 14, 77);
  }

  // Items Table
  const tableData =
    orderItems?.map((item) => [
      item.product_name,
      item.quantity.toString(),
      currency(item.unit_price),
      currency(item.line_total_amount ?? (item.quantity * item.unit_price)),
    ]) || [];

  autoTable(doc, {
    startY: 85,
    head: [["Produto", "Qtd", "Vlr Unit", "Subtotal"]],
    body: tableData,
    headStyles: { fillColor: darkColor },
    foot: [["", "", "TOTAL", currency(orderTotal)]],
    footStyles: { fillColor: primaryColor, textColor: darkColor, fontStyle: "bold" },
  });

  const breakdown = commercialBreakdown(orderData);
  if (breakdown.length > 0) {
    const breakdownY = lastTableY(doc) + 7;
    autoTable(doc, {
      startY: breakdownY,
      theme: "plain",
      body: breakdown,
      columnStyles: { 1: { halign: "right" } },
    });
  }

  // Audit Trail
  const currentY = fitY(doc, lastTableY(doc) + 20, 30);
  doc.setFontSize(14);
  doc.text("LINHA DO TEMPO DO PEDIDO", 14, currentY);

  autoTable(doc, {
    startY: currentY + 5,
    head: [["Data/Hora", "Origem", "Evento", "Responsável"]],
    body: timelineRows(dossier),
    headStyles: { fillColor: darkColor },
    columnStyles: { 0: { cellWidth: 30 }, 1: { cellWidth: 28 }, 3: { cellWidth: 35 } },
  });

  // Seal
  const finalY = fitY(doc, lastTableY(doc) + 30, 30);
  doc.setDrawColor(primaryColor);
  doc.setLineWidth(1);
  doc.rect(14, finalY, 182, 30);
  doc.setFontSize(12);
  doc.setTextColor(darkColor);
  doc.text("RELATÓRIO OPERACIONAL", 105, finalY + 12, { align: "center" });
  doc.setFontSize(8);
  doc.text(
    "Este relatório apresenta os dados operacionais disponíveis no momento da emissão.",
    105,
    finalY + 20,
    { align: "center" }
  );

  doc.save(`Dossie-Sicoob-${orderData.order_number}.pdf`);
}

/** A tela manda lista vazia também quando a leitura falhou ou não terminou. `null` = falhou de novo. */
async function resolveItems({ orderData, orderItems }: ExportDossierOptions) {
  if (orderItems.length > 0) return orderItems;
  return sicoobOrderService.getOrderItems(orderData.id).catch(() => null);
}

async function buildDossier(options: ExportDossierOptions) {
  const loadingToast = toast.loading("Montando o dossiê do pedido...");
  try {
    const [dossier, items] = await Promise.all([
      loadOrderDossier(options.orderData.id),
      resolveItems(options),
    ]);
    if (!items) dossier.failed.push("items");
    saveDossierPdf({ ...options, orderItems: items ?? [] }, dossier);
    if (dossier.failed.length > 0) {
      toast.warning("Dossiê gerado incompleto", {
        description: `Não foi possível carregar: ${sourceList(dossier.failed)}.`,
      });
    } else {
      toast.success("Dossiê exportado com sucesso");
    }
  } catch (error) {
    toast.error("Não foi possível gerar o dossiê", {
      description: error instanceof Error ? error.message : undefined,
    });
  } finally {
    toast.dismiss(loadingToast);
  }
};

const exportsInProgress = new Map<string, Promise<void>>();

/**
 * Gera o PDF mesmo com fonte indisponível, avisando o que ficou de fora.
 * Novo pedido de exportação do mesmo pedido, com uma em andamento, não gera outro PDF.
 */
export const exportOrderDossier = (options: ExportDossierOptions): Promise<void> => {
  const orderId = options.orderData.id;
  const running = exportsInProgress.get(orderId);
  if (running) return running;
  const task = buildDossier(options).finally(() => exportsInProgress.delete(orderId));
  exportsInProgress.set(orderId, task);
  return task;
};
