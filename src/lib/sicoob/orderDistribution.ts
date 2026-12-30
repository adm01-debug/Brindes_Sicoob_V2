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
  id: string;
  codigo: string;
  nome: string;
  endereco?: string;
  cidade?: string;
  uf?: string;
}

export interface DistributionPreviewBalance {
  order_item_id: string;
  product_name: string;
  quantity: number;
  /** Ja distribuido antes desta importacao. */
  distributed?: number;
}

export interface DistributionPreviewRow {
  line: number;
  /** Codigo como veio na planilha: aparece na tabela antes do nome. */
  pa_codigo: string;
  pa_id: string | null;
  pa_nome: string | null;
  order_item_id: string;
  quantity: number;
  required_date: string | null;
  restrictions: string | null;
  status: 'ok' | 'erro';
  problemas: string[];
}

export interface DistributionPreviewSaldo {
  order_item_id: string;
  product_name: string;
  quantity: number;
  distributed: number;
  saldo: number;
  excedido: boolean;
}

export interface DistributionPreview {
  rows: DistributionPreviewRow[];
  descartadas: string[];
  saldoPorItem: DistributionPreviewSaldo[];
  okCount: number;
  erroCount: number;
  /** Alguma linha valida passou do saldo do item? Trava o aplicar. */
  temExcesso: boolean;
}

const CABECALHO_DISTRIBUICAO = ['codigo_pa', 'produto', 'quantidade', 'data_necessaria', 'restricoes'];

/** Cabecalho + uma linha de exemplo com o primeiro item real do pedido. */
export function distributionTemplateRows(items: DistributionItem[]): string[][] {
  const primeiro = items[0]?.product_name;
  return [
    CABECALHO_DISTRIBUICAO,
    ['', primeiro ?? 'Nome exato do produto no pedido', '', '', ''],
  ];
}

function diaLocal(instante: Date): string {
  const ano = instante.getFullYear();
  const mes = String(instante.getMonth() + 1).padStart(2, '0');
  const dia = String(instante.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

/**
 * Veredito da importacao: cada linha do CSV vira ok/erro mostrando o motivo.
 * O saldo so conta linhas validas, senao uma linha com PA errado "gastaria"
 * quantidade que na verdade vai ser importada.
 */
export function previewDistributionImport(entrada: {
  parsed: DistributionCsvResult;
  pas: DistributionPreviewPa[];
  balance: DistributionPreviewBalance[];
  agora?: Date;
}): DistributionPreview {
  const { parsed, pas, balance } = entrada;
  const hoje = diaLocal(entrada.agora ?? new Date());
  const paPorCodigo = new Map(pas.map(pa => [pa.codigo.trim().toLowerCase(), pa]));
  const saldoPorItem: DistributionPreviewSaldo[] = balance.map(item => {
    const distributed = Number(item.distributed ?? 0);
    const saldo = Number(item.quantity) - distributed;
    return {
      order_item_id: item.order_item_id,
      product_name: item.product_name,
      quantity: Number(item.quantity),
      distributed,
      saldo,
      excedido: saldo < 0,
    };
  });
  const validoPorItem = new Map<string, number>();
  const rows: DistributionPreviewRow[] = parsed.rows.map((row, index) => {
    const problemas: string[] = [];
    const pa = paPorCodigo.get(row.pa_codigo.trim().toLowerCase());
    if (!pa) problemas.push(`PA ${row.pa_codigo} não existe nesta cooperativa.`);
    if (row.required_date && row.required_date < hoje) {
      problemas.push(`Data necessária ${row.required_date} já passou.`);
    }
    if (problemas.length > 0) {
      return {
        line: index + 2,
        pa_codigo: row.pa_codigo,
        pa_id: null,
        pa_nome: null,
        order_item_id: row.order_item_id,
        quantity: row.quantity,
        required_date: row.required_date,
        restrictions: row.restrictions,
        status: 'erro',
        problemas,
      };
    }
    validoPorItem.set(row.order_item_id, (validoPorItem.get(row.order_item_id) ?? 0) + row.quantity);
    return {
      line: index + 2,
      pa_codigo: row.pa_codigo,
      pa_id: pa!.id,
      pa_nome: pa!.nome,
      order_item_id: row.order_item_id,
      quantity: row.quantity,
      required_date: row.required_date,
      restrictions: row.restrictions,
      status: 'ok',
      problemas,
    };
  });
  for (const item of saldoPorItem) {
    const importado = validoPorItem.get(item.order_item_id) ?? 0;
    item.saldo = item.saldo - importado;
    item.excedido = item.saldo < 0;
  }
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

export interface DistributionDestinationRow {
  pa_id: string;
  pa_nome: string | null;
  order_item_id: string;
  quantity: number;
  required_date: string;
  restrictions: string;
}

/** Somente linhas aprovadas viram destino; linha reprovada fica na previa. */
export function previewToDestinations(preview: DistributionPreview): DistributionDestinationRow[] {
  return preview.rows
    .filter(row => row.status === 'ok' && row.pa_id)
    .map(row => ({
      pa_id: row.pa_id as string,
      pa_nome: row.pa_nome,
      order_item_id: row.order_item_id,
      quantity: row.quantity,
      required_date: row.required_date ?? '',
      restrictions: row.restrictions ?? '',
    }));
}

export interface DistributionDraftRow {
  key: string;
  order_item_id: string;
  pa_id: string;
  quantity: number;
  required_date?: string;
  restrictions?: string;
}

export interface DistributionDestinationPayload {
  order_item_id: string;
  quantity: number;
  destination_name: string;
  address_snapshot: Record<string, string>;
  required_date: string | null;
  restrictions: string | null;
}

/** Congela o endereco que o vendedor viu: mudar o cadastro depois nao altera o pedido. */
function congelarEndereco(pa: DistributionPreviewPa | undefined): Record<string, string> {
  if (!pa) return {};
  const snapshot: Record<string, string> = {};
  if (pa.codigo) snapshot.codigo = pa.codigo;
  if (pa.endereco) snapshot.endereco = pa.endereco;
  if (pa.cidade) snapshot.cidade = pa.cidade;
  if (pa.uf) snapshot.uf = pa.uf;
  return snapshot;
}

function rascunhoPreenchido(row: DistributionDraftRow): boolean {
  return Boolean(row.pa_id) && Boolean(row.order_item_id) && row.quantity > 0;
}

/**
 * Converte o rascunho da tela no que vai para o banco. Linha em branco ou
 * abandonada fica de fora: o que nao foi preenchido nao vira destino.
 */
export function rowsToDestinationPayload(
  rows: DistributionDraftRow[],
  pas: DistributionPreviewPa[],
): DistributionDestinationPayload[] {
  const paPorId = new Map(pas.map(pa => [pa.id, pa]));
  return rows.filter(rascunhoPreenchido).map(row => {
    const pa = paPorId.get(row.pa_id);
    return {
      order_item_id: row.order_item_id,
      quantity: row.quantity,
      destination_name: pa?.nome ?? 'Destino sem nome',
      address_snapshot: congelarEndereco(pa),
      required_date: row.required_date || null,
      restrictions: row.restrictions?.trim() || null,
    };
  });
}
