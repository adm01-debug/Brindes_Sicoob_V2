import type { OrderStatus } from '@/types/sicoob/orders';

/**
 * PLB-23/SIC-023: estágios em que a distribuição manual por destino ainda
 * pode ser definida/alterada (antes da separação física do pedido). Espelha
 * `sicoob_order_distribution_editable_status` da migration
 * 20261211130000_plb23_distribuicao_manual_destino.sql.
 */
const DISTRIBUTION_EDITABLE_STATUSES: readonly OrderStatus[] = [
  'draft', 'pending', 'waiting_approval', 'escalated_to_board', 'confirmed',
  'logistic', 'in_production',
];

export function canEditOrderDistribution(status: OrderStatus): boolean {
  return DISTRIBUTION_EDITABLE_STATUSES.includes(status);
}

export interface DistributionItem {
  order_item_id: string;
  product_name: string;
}

export interface DistributionCsvRow {
  pa_codigo: string;
  order_item_id: string;
  quantity: number;
  required_date: string | null;
  restrictions: string | null;
}

export interface DistributionCsvResult {
  rows: DistributionCsvRow[];
  errors: string[];
}

/**
 * Importa planilha (CSV com `;`) no formato:
 * codigo_pa;produto;quantidade;data_necessaria(AAAA-MM-DD opcional);restricoes(opcional)
 * O produto é casado por nome exato (sem diferenciar maiúsculas/minúsculas)
 * contra os itens já existentes no pedido.
 */
function parseRequiredDate(dataRaw: string | undefined, lineNumber: number): { date: string | null; error?: string } {
  if (!dataRaw) return { date: null };
  if (/^\d{4}-\d{2}-\d{2}$/.test(dataRaw)) return { date: dataRaw };
  return { date: null, error: `Linha ${lineNumber}: data "${dataRaw}" deve estar no formato AAAA-MM-DD; ignorada.` };
}

function parseLineQuantity(quantidadeRaw: string, lineNumber: number): { quantity?: number; error?: string } {
  const quantity = Number(quantidadeRaw.replace(',', '.'));
  if (!Number.isFinite(quantity) || quantity <= 0) {
    return { error: `Linha ${lineNumber}: quantidade "${quantidadeRaw}" inválida.` };
  }
  return { quantity };
}

function parseDistributionLine(
  line: string,
  lineNumber: number,
  byName: Map<string, string>,
): { row?: DistributionCsvRow; error?: string } {
  const [paCodigo, produto, quantidadeRaw, dataRaw, restricoes] = line.split(';').map(col => col.trim());
  if (!paCodigo || !produto || !quantidadeRaw) {
    return { error: `Linha ${lineNumber}: faltam colunas obrigatórias (código do PA, produto, quantidade).` };
  }
  const orderItemId = byName.get(produto.trim().toLowerCase());
  if (!orderItemId) {
    return { error: `Linha ${lineNumber}: produto "${produto}" não encontrado nos itens do pedido.` };
  }
  const { quantity, error: quantityError } = parseLineQuantity(quantidadeRaw, lineNumber);
  if (quantityError || quantity === undefined) return { error: quantityError };
  const { date: requiredDate, error: dateError } = parseRequiredDate(dataRaw, lineNumber);
  return {
    row: {
      pa_codigo: paCodigo,
      order_item_id: orderItemId,
      quantity: Math.trunc(quantity),
      required_date: requiredDate,
      restrictions: restricoes?.trim() || null,
    },
    error: dateError,
  };
}

export function parseDistributionCsv(text: string, items: DistributionItem[]): DistributionCsvResult {
  const rows: DistributionCsvRow[] = [];
  const errors: string[] = [];
  const byName = new Map(items.map(item => [item.product_name.trim().toLowerCase(), item.order_item_id]));
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  lines.forEach((line, index) => {
    if (/^codigo_pa/i.test(line)) return; // ignora cabeçalho opcional
    const { row, error } = parseDistributionLine(line, index + 1, byName);
    if (error) errors.push(error);
    if (row) rows.push(row);
  });
  return { rows, errors };
}