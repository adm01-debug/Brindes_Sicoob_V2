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
export interface DistributionPreviewPa {
  pa_id: string;
  pa_codigo: string;
  pa_nome: string;
}

export interface DistributionPreviewBalance {
  order_item_id?: string;
  product_name?: string;
  quantidade_pedida?: number;
  quantidade_distribuida?: number;
  saldo?: number;
}

export interface DistributionPreviewRow {
  line: number;
  pa_codigo: string;
  pa_nome: string | null;
  order_item_id: string;
  quantity: number;
  status: 'ok' | 'erro';
  problemas: string[];
}

export interface DistributionPreviewSaldo {
  order_item_id: string;
  product_name: string;
  quantidade_pedida: number;
  quantidade_distribuida: number;
  saldo: number;
  excedido: boolean;
}

export interface DistributionPreview {
  rows: DistributionPreviewRow[];
  descartadas: string[];
  saldoPorItem: DistributionPreviewSaldo[];
  okCount: number;
  erroCount: number;
  /** Alguma linha estourou o saldo do destino? Basta uma para travar o aplicar. */
  temExcesso: boolean;
}

/** Cabecalho + uma linha por item, para o vendedor so preencher PA e quantidade. */
export function distributionTemplateRows(items: DistributionItem[]): string[][] {
  const linhas: string[][] = [
    ['codigo_pa', 'produto', 'quantidade', 'data_necessaria', 'restricoes'],
  ];
  for (const item of items) linhas.push(['', item.product_name, '', '', '']);
  return linhas;
}

/**
 * Veredito da distribuicao: para cada linha do CSV decide se pode entrar
 * (PA existe, produto e do pedido, quantidade dentro do saldo do destino).
 */
export function previewDistributionImport(entrada: {
  parsed: DistributionCsvResult;
  pas: DistributionPreviewPa[];
  balance: DistributionPreviewBalance[];
}): DistributionPreview {
  const { parsed, pas, balance } = entrada;
  const paPorCodigo = new Map(pas.map(pa => [pa.pa_codigo.trim().toLowerCase(), pa]));
  const saldoPorItem: DistributionPreviewSaldo[] = balance.map(item => {
    const pedida = Number(item.quantidade_pedida ?? 0);
    const distribuida = Number(item.quantidade_distribuida ?? 0);
    const saldo = Number(item.saldo ?? pedida - distribuida);
    return {
      order_item_id: String(item.order_item_id ?? ''),
      product_name: String(item.product_name ?? ''),
      quantidade_pedida: pedida,
      quantidade_distribuida: distribuida,
      saldo,
      excedido: saldo < 0,
    };
  });
  const consumidoPorItem = new Map<string, number>();
  const rows: DistributionPreviewRow[] = parsed.rows.map((row, index) => {
    const problemas: string[] = [];
    const pa = paPorCodigo.get(row.pa_codigo.trim().toLowerCase());
    if (!pa) problemas.push(`PA ${row.pa_codigo} nao existe neste pedido.`);
    const jaColocado = consumidoPorItem.get(row.order_item_id) ?? 0;
    const saldoItem = saldoPorItem.find(item => item.order_item_id === row.order_item_id);
    const disponivel = saldoItem ? saldoItem.saldo - jaColocado : null;
    if (disponivel !== null && row.quantity > disponivel) {
      problemas.push(`Quantidade ${row.quantity} acima do saldo (${Math.max(disponivel, 0)}).`);
    }
    consumidoPorItem.set(row.order_item_id, jaColocado + row.quantity);
    return {
      line: index + 1,
      pa_codigo: row.pa_codigo,
      pa_nome: pa?.pa_nome ?? null,
      order_item_id: row.order_item_id,
      quantity: row.quantity,
      status: problemas.length === 0 ? 'ok' : 'erro',
      problemas,
    };
  });
  const okCount = rows.filter(row => row.status === 'ok').length;
  return {
    rows,
    descartadas: parsed.errors,
    saldoPorItem,
    okCount,
    erroCount: rows.length - okCount,
    temExcesso: saldoPorItem.some(item => item.excedido),
  };
}
