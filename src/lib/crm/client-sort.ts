/**
 * Ordenacao da lista de clientes.
 *
 * O dropdown "Ordenar por" da `ClientsPage` era decorativo: os quatro itens
 * nao tinham handler e a lista sempre saia como o CRM devolvia. Como o CRM
 * externo e somente leitura daqui (ver `lib/crm-db.ts`), a ordem e aplicada
 * no cliente, sobre o que ja veio.
 */
export type ClientSort = "name" | "created" | "volume" | "lastOrder";

export const CLIENT_SORT_LABELS: Record<ClientSort, string> = {
  name: "Nome (A-Z)",
  created: "Data de Cadastro",
  volume: "Volume de Compras",
  lastOrder: "Último Pedido",
};

export interface SortableClient {
  id: string;
  nome_fantasia?: string | null;
  razao_social?: string | null;
  created_at?: string | null;
  total_compras?: number | null;
  ultima_compra?: string | null;
}

function displayName(client: SortableClient): string {
  return (client.nome_fantasia || client.razao_social || "").trim().toLowerCase();
}

/** Timestamp em ms; 0 para ausente, para o vazio ir sempre ao fim. */
function timeValue(value?: string | null): number {
  if (!value) return 0;
  const parsed = new Date(value).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function sortClients<T extends SortableClient>(clients: ReadonlyArray<T>, sort: ClientSort): T[] {
  const copy = [...clients];
  switch (sort) {
    case "created":
      return copy.sort((a, b) => timeValue(b.created_at) - timeValue(a.created_at));
    case "volume":
      return copy.sort((a, b) => (b.total_compras ?? 0) - (a.total_compras ?? 0));
    case "lastOrder":
      return copy.sort((a, b) => timeValue(b.ultima_compra) - timeValue(a.ultima_compra));
    default:
      return copy.sort((a, b) => displayName(a).localeCompare(displayName(b), "pt-BR"));
  }
}