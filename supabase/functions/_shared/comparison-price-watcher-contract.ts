/**
 * Regras decidíveis do `comparison-price-watcher`, fora do handler.
 *
 * Existe porque o `index.ts` chama `Deno.serve` no carregamento do módulo e
 * não pode ser importado por teste. O mesmo motivo de
 * `webhook-dispatcher-contract.ts`.
 *
 * O que estava errado antes: o watcher inseria em `workspace_notifications`
 * uma linha por (usuário × produto), sem nenhuma checagem de duplicata e sem
 * `incident_key`. Como a janela de avaliação é de 7 dias, cada execução diária
 * recalculava a MESMA queda e inseria notificação nova — e o trigger
 * `trg_workspace_notification_push` dispara um push por linha. Três produtos em
 * queda viravam 21 linhas no sino para um único evento. As duas irmãs
 * (`favorites-watcher`, `collections-watcher`) já agregavam por usuário e já
 * tinham dedupe; esta tinha ficado de fora.
 *
 * Nota para quem ler a migration: `20261201220000_agenda_watchers_de_preco.sql`
 * justifica a cadência diária dizendo que "a janela de dedupe das três é a
 * mesma (24h)". Isso era **falso** quando foi escrito — esta edge não tinha
 * dedupe nenhum. A migration é imutável e ficou como está; este arquivo é o que
 * tornou a afirmação verdadeira. Se um dia esta janela ou esta `category`
 * mudarem, aquele comentário volta a mentir.
 */

/** Mesma janela das duas irmãs. */
export const DEDUPE_WINDOW_HOURS = 24;

/** Mesma `category` em que o dedupe consulta: trocar uma exige trocar a outra. */
export const CATEGORIA = "comparisons";

export interface QuedaDeProduto {
  pid: string;
  pct: number;
}

/**
 * Chave da ocorrência do dia. Igual em forma à das irmãs
 * (`favorites_drop:<dia>`): o dia no nome mais a janela de 24h impedem que uma
 * segunda execução no mesmo dia duplique o alerta.
 */
export function incidentKeyDoDia(agora: Date): string {
  return `comparison_drop:${agora.toISOString().slice(0, 10)}`;
}

/**
 * Junta as quedas por usuário, para sair UMA notificação por pessoa em vez de
 * uma por produto.
 */
export function agregarQuedasPorUsuario(
  quedasPorProduto: Array<{ pid: string; pct: number; usuarios: Iterable<string> }>,
): Map<string, QuedaDeProduto[]> {
  const porUsuario = new Map<string, QuedaDeProduto[]>();
  for (const { pid, pct, usuarios } of quedasPorProduto) {
    for (const userId of usuarios) {
      const lista = porUsuario.get(userId) ?? [];
      lista.push({ pid, pct });
      porUsuario.set(userId, lista);
    }
  }
  return porUsuario;
}

export interface NotificacaoDeQueda {
  title: string;
  message: string;
  /** As três maiores quedas, para o corpo da notificação. */
  maiores: QuedaDeProduto[];
  totalDrops: number;
}

/** Título e texto, no singular ou agregado, a partir das quedas do usuário. */
export function montarNotificacao(quedas: QuedaDeProduto[], lookbackDays: number): NotificacaoDeQueda {
  const maiores = [...quedas].sort((a, b) => b.pct - a.pct);
  const maior = maiores[0];
  if (!maior) {
    throw new Error("montarNotificacao exige ao menos uma queda");
  }
  const umaSo = quedas.length === 1;
  return {
    title: umaSo ? "Preço caiu em produto comparado" : "Preços caíram em produtos comparados",
    message: umaSo
      ? `Queda de ${maior.pct.toFixed(1)}% nos últimos ${lookbackDays} dias.`
      : `${quedas.length} produtos comparados caíram de preço; a maior queda foi de ${maior.pct.toFixed(1)}% nos últimos ${lookbackDays} dias.`,
    maiores: maiores.slice(0, 3),
    totalDrops: quedas.length,
  };
}

/** Cliente mínimo que o dedupe precisa; permite injetar um falso no teste. */
export interface ConsultaDeNotificacao {
  from: (tabela: string) => {
    select: (cols: string) => {
      eq: (col: string, val: unknown) => any;
    };
  };
}

/**
 * Já existe notificação desta mesma ocorrência para este usuário na janela?
 *
 * O filtro por `category` não é decorativo: sem ele a consulta varreria
 * notificação de outra origem, e um `incident_key` repetido por acidente
 * silenciaria o alerta errado.
 */
export async function jaNotificado(
  service: ConsultaDeNotificacao,
  userId: string,
  key: string,
  agora: Date,
): Promise<boolean> {
  const since = new Date(agora.getTime() - DEDUPE_WINDOW_HOURS * 3600 * 1000).toISOString();
  const { data } = await service
    .from("workspace_notifications")
    .select("id")
    .eq("user_id", userId)
    .eq("category", CATEGORIA)
    .gte("created_at", since)
    .filter("metadata->>incident_key", "eq", key)
    .limit(1);
  return (data ?? []).length > 0;
}
