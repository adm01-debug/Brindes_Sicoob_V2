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
// ---------------------------------------------------------------------------
// SIC-132 - previsao da importacao antes de gravar.
//
// O parser sozinho diz se a linha e legivel; nao diz se ela cabe no pedido.
// Uma planilha de 600 kits costuma trazer tres erros de negocio que o texto
// puro nao pega: PA inexistente na cooperativa, quantidade acima do saldo do
// item e data necessaria no passado. Aqui cada linha recebe um veredito e o
// total por item e conferido contra o saldo antes de qualquer escrita.
// ---------------------------------------------------------------------------

export interface DistributionPreviewPa {
  id: string;
  codigo: string;
  nome?: string | null;
}

export interface DistributionPreviewBalance {
  order_item_id: string;
  product_name: string;
  quantity: number;
  /** Ja distribuido antes desta importacao. */
  distributed?: number;
}

export type DistributionPreviewStatus = 'ok' | 'erro';

export interface DistributionPreviewRow extends DistributionCsvRow {
  line: number;
  pa_id: string | null;
  pa_nome: string | null;
  status: DistributionPreviewStatus;
  problemas: string[];
}

export interface DistributionPreview {
  rows: DistributionPreviewRow[];
  /** Linhas que nao entraram nem como candidatas (texto ilegivel). */
  descartadas: string[];
  okCount: number;
  erroCount: number;
  /** Saldo que sobra por item depois de aplicar as linhas validas. */
  saldoPorItem: Array<{ order_item_id: string; product_name: string; saldo: number; excedido: boolean }>;
  /** Algum item ficou acima do total do pedido: bloquear a gravacao. */
  temExcesso: boolean;
}

function normalizarCodigo(valor: string): string {
  return valor.trim().toUpperCase();
}

function hojeIso(agora: Date): string {
  return agora.toISOString().slice(0, 10);
}

/**
 * Veredito de uma linha: PA existente, data futura e item do pedido. Toda
 * reprovacao vira mensagem; nenhuma linha e descartada em silencio.
 */
function avaliarLinha(
  row: DistributionCsvRow,
  index: number,
  ctx: { hoje: string; paPorCodigo: Map<string, DistributionPreviewPa>; itemIds: Set<string> },
): DistributionPreviewRow {
  const problemas: string[] = [];
  const pa = ctx.paPorCodigo.get(normalizarCodigo(row.pa_codigo));
  if (!pa) problemas.push(`PA "${row.pa_codigo}" não existe ou está inativo nesta cooperativa.`);
  if (row.required_date && row.required_date < ctx.hoje) problemas.push(`Data necessária ${row.required_date} já passou.`);
  if (!ctx.itemIds.has(row.order_item_id)) problemas.push('Item não pertence a este pedido.');

  return {
    ...row,
    line: index + 2, // +1 do cabeçalho, +1 porque planilha começa em 1
    pa_id: pa?.id ?? null,
    pa_nome: pa?.nome ?? null,
    status: problemas.length === 0 ? 'ok' : 'erro',
    problemas,
  };
}

/**
 * Casa as linhas do CSV com os PAs reais e o saldo de cada item. Nada e
 * descartado em silencio: toda linha sai com status e motivo.
 */
export function previewDistributionImport(input: {
  parsed: DistributionCsvResult;
  pas: DistributionPreviewPa[];
  balance: DistributionPreviewBalance[];
  agora?: Date;
}): DistributionPreview {
  const hoje = hojeIso(input.agora ?? new Date());
  const paPorCodigo = new Map(input.pas.map(pa => [normalizarCodigo(pa.codigo), pa]));
  const itemPorId = new Map(input.balance.map(item => [item.order_item_id, item]));

  const rows: DistributionPreviewRow[] = input.parsed.rows.map((row, index) =>
    avaliarLinha(row, index, { hoje, paPorCodigo, itemIds: new Set(itemPorId.keys()) }),
  );

  // A soma so vale para linhas que passaram; uma linha ruim nao pode consumir saldo.
  const consumido = new Map<string, number>();
  rows.filter(row => row.status === 'ok').forEach(row => {
    consumido.set(row.order_item_id, (consumido.get(row.order_item_id) ?? 0) + row.quantity);
  });

  const saldoPorItem = input.balance.map(item => {
    const usado = (item.distributed ?? 0) + (consumido.get(item.order_item_id) ?? 0);
    const saldo = item.quantity - usado;
    return {
      order_item_id: item.order_item_id,
      product_name: item.product_name,
      saldo,
      excedido: saldo < 0,
    };
  });

  return {
    rows,
    descartadas: input.parsed.errors,
    okCount: rows.filter(row => row.status === 'ok').length,
    erroCount: rows.filter(row => row.status === 'erro').length,
    saldoPorItem,
    temExcesso: saldoPorItem.some(item => item.excedido),
  };
}

/** Modelo da planilha de distribuicao, com uma linha de exemplo. */
export function distributionTemplateRows(items: DistributionItem[]): string[][] {
  const cabecalho = ['codigo_pa', 'produto', 'quantidade', 'data_necessaria', 'restricoes'];
  const exemplo = items[0];
  const corpo = exemplo
    ? [['PA001', exemplo.product_name, '50', '', 'Entregar pela manhã']]
    : [['PA001', 'Nome exato do produto do pedido', '50', '2027-03-01', '']];
  return [cabecalho, ...corpo];
}

/**
 * Converte as linhas aprovadas da previsao no formato editavel da tela. So
 * entram as linhas com status ok e PA resolvido: linha com erro nunca vira
 * destino, para nao gravar PA vazio ou quantidade inventada.
 */
export function previewToDestinations(
  preview: DistributionPreview,
): Array<{ order_item_id: string; pa_id: string; quantity: number; required_date: string; restrictions: string }> {
  return preview.rows
    .filter(row => row.status === 'ok' && row.pa_id !== null)
    .map(row => ({
      order_item_id: row.order_item_id,
      pa_id: row.pa_id as string,
      quantity: row.quantity,
      required_date: row.required_date ?? '',
      restrictions: row.restrictions ?? '',
    }));
}

/**
 * Monta o payload de gravacao a partir das linhas da tela. Linha sem PA, sem
 * item ou com quantidade zero e rascunho abandonado e nao deve ser enviada.
 */
export interface DistributionDestinationPa {
  id: string;
  codigo: string;
  nome: string;
  endereco?: string | null;
  cidade?: string | null;
  uf?: string | null;
}

export function rowsToDestinationPayload<T extends { order_item_id: string; pa_id: string; quantity: number; required_date: string; restrictions: string }>(
  rows: T[],
  pas: DistributionDestinationPa[],
): Array<{ order_item_id: string; pa_id: string; destination_name: string; address_snapshot: Record<string, string | null>; quantity: number; required_date: string | null; restrictions: string | null }> {
  const pasById = new Map(pas.map(pa => [pa.id, pa]));
  return rows
    .filter(row => row.pa_id.length > 0 && row.order_item_id.length > 0 && row.quantity > 0)
    .map(row => {
      const pa = pasById.get(row.pa_id);
      const address_snapshot: Record<string, string | null> = pa
        ? { codigo: pa.codigo, endereco: pa.endereco ?? null, cidade: pa.cidade ?? null, uf: pa.uf ?? null }
        : {};
      return {
        order_item_id: row.order_item_id,
        pa_id: row.pa_id,
        destination_name: pa?.nome || 'Destino sem nome',
        address_snapshot,
        quantity: row.quantity,
        required_date: row.required_date || null,
        restrictions: row.restrictions.trim() || null,
      };
    });
}
