/**
 * EDG-50: decisões puras das ferramentas de catálogo/estoque e de pedido.
 *
 * O `index.ts` do mcp-server é um monolito de transporte; o que decide o que o
 * cliente vê (limite, normalização, recusa) mora aqui para poder ser testado
 * sem rede nem banco.
 */

/** Teto de linhas por chamada — igual ao das ferramentas que já existiam. */
export const LIMITE_MAXIMO = 50;
export const LIMITE_PADRAO = 20;

/** Normaliza o `limit` pedido pelo cliente para [1, LIMITE_MAXIMO]. */
export function normalizarLimite(bruto: unknown): number {
  const n = Number(bruto ?? LIMITE_PADRAO);
  if (!Number.isFinite(n)) return LIMITE_PADRAO;
  return Math.min(Math.max(Math.trunc(n), 1), LIMITE_MAXIMO);
}

/**
 * Termo de busca de catálogo: exige 2+ caracteres.
 *
 * Busca vazia no catálogo externo vira "liste tudo" — devolve centenas de
 * produtos por chamada, consome cota do fornecedor e não responde a pergunta
 * de ninguém. Por isso é recusada antes de sair daqui.
 */
export function termoDeBuscaValido(bruto: unknown): { ok: true; termo: string } | { ok: false; motivo: string } {
  const termo = String(bruto ?? "").trim();
  if (termo.length < 2) {
    return { ok: false, motivo: "Informe ao menos 2 caracteres (nome, SKU ou categoria do produto)." };
  }
  return { ok: true, termo: termo.slice(0, 80) };
}

/** Uma variante só é "disponível" quando o estoque é número positivo. */
export function estaDisponivel(estoque: unknown): boolean {
  const n = Number(estoque);
  return Number.isFinite(n) && n > 0;
}

export interface ProdutoNoCatalogo {
  id?: string | null;
  name?: string | null;
  sku?: string | null;
  category_name?: string | null;
  sale_price?: number | null;
  price?: number | null;
}

export interface VarianteNoCatalogo {
  product_id?: string | null;
  sku?: string | null;
  color_name?: string | null;
  stock_quantity?: number | null;
}

export interface ProdutoResumido {
  id: string;
  nome: string;
  sku: string | null;
  categoria: string | null;
  preco: number | null;
  disponivel: boolean;
  estoque_total: number;
  variantes: Array<{ sku: string | null; cor: string | null; estoque: number }>;
}

/**
 * Junta produto + variantes numa resposta única. Produto sem variante continua
 * aparecendo: "sem estoque cadastrado" é informação, sumir é engano.
 */
export function resumirProdutos(
  produtos: ProdutoNoCatalogo[],
  variantes: VarianteNoCatalogo[],
): ProdutoResumido[] {
  const porProduto = new Map<string, VarianteNoCatalogo[]>();
  for (const v of variantes) {
    const chave = String(v.product_id ?? "");
    if (!chave) continue;
    const atual = porProduto.get(chave);
    if (atual) atual.push(v);
    else porProduto.set(chave, [v]);
  }

  return produtos.map((p) => {
    const id = String(p.id ?? "");
    const minhas = porProduto.get(id) ?? [];
    const variantesResumo = minhas.map((v) => ({
      sku: v.sku ?? null,
      cor: v.color_name ?? null,
      estoque: Number.isFinite(Number(v.stock_quantity)) ? Number(v.stock_quantity) : 0,
    }));
    const estoqueTotal = variantesResumo.reduce((soma, v) => soma + v.estoque, 0);
    const precoBruto = Number(p.sale_price ?? p.price ?? 0);
    return {
      id,
      nome: String(p.name ?? ""),
      sku: p.sku ?? null,
      categoria: p.category_name ?? null,
      preco: Number.isFinite(precoBruto) && precoBruto > 0 ? precoBruto : null,
      disponivel: variantesResumo.some((v) => estaDisponivel(v.estoque)),
      estoque_total: estoqueTotal,
      variantes: variantesResumo,
    };
  });
}

/** Pedido exposto ao MCP: identifica sem vazar dado pessoal do cliente. */
export interface PedidoNoBanco {
  id: string;
  order_number?: string | null;
  status?: string | null;
  fulfillment_status?: string | null;
  total?: number | null;
  created_at?: string | null;
  updated_at?: string | null;
  tracking_number?: string | null;
  shipping_carrier?: string | null;
  shipping_delivery_forecast?: string | null;
  client_name?: string | null;
}

export function resumirPedido(p: PedidoNoBanco) {
  return {
    id: p.id,
    numero: p.order_number ?? null,
    status: p.status ?? null,
    entrega: p.fulfillment_status ?? null,
    total: Number(p.total ?? 0),
    criado_em: p.created_at ?? null,
    atualizado_em: p.updated_at ?? null,
    rastreio: p.tracking_number ?? null,
    transportadora: p.shipping_carrier ?? null,
    previsao_entrega: p.shipping_delivery_forecast ?? null,
    cliente: p.client_name ?? null,
  };
}
