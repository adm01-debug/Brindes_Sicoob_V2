// Re-rank dos candidatos do catálogo externo pelo RPC local
// `search_products_semantic(_query text, _products jsonb, _limit integer)`.
// O catálogo externo é somente leitura e não tem o pg_trgm do projeto oficial,
// por isso os candidatos viajam no parâmetro `_products`.

export interface CandidatoCatalogo {
  id?: unknown;
  name?: unknown;
  description?: unknown;
  tags?: unknown;
  category_name?: unknown;
  relevance: number;
  [coluna: string]: unknown;
}

interface LinhaRanqueada {
  product_id: string;
  score: number;
  matched_field?: string;
}

interface ClienteRpc {
  rpc(
    nome: string,
    argumentos: Record<string, unknown>,
  ): PromiseLike<{ data: LinhaRanqueada[] | null; error: { message: string } | null }>;
}

/**
 * Devolve os candidatos ordenados pelo score do RPC. Quando o RPC falha ou não
 * casa nada, devolve os primeiros `limite` candidatos na ordem do catálogo —
 * a busca visual nunca deixa de responder por causa do re-rank.
 */
export async function ranquearCandidatos(
  cliente: ClienteRpc,
  consulta: string,
  candidatos: CandidatoCatalogo[],
  limite = 20,
): Promise<CandidatoCatalogo[]> {
  if (candidatos.length === 0) return [];

  const { data, error } = await cliente.rpc('search_products_semantic', {
    _query: consulta,
    _products: candidatos.map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      tags: p.tags,
      category: p.category_name,
    })),
    _limit: limite,
  });

  if (error) {
    console.warn('[visual-search] re-rank indisponível:', error.message);
    return candidatos.slice(0, limite);
  }

  const porId = new Map(candidatos.map((p) => [String(p.id), p]));
  const ranqueados = (data ?? [])
    .map((linha) => {
      const candidato = porId.get(String(linha.product_id));
      return candidato ? { ...candidato, relevance: linha.score } : null;
    })
    .filter((p): p is CandidatoCatalogo => p !== null);

  return ranqueados.length > 0 ? ranqueados.slice(0, limite) : candidatos.slice(0, limite);
}
