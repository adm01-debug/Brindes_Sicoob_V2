/**
 * Catálogo de canais de entrega (`notification_channels`) — kill switch global.
 *
 * Decisão efetiva de entrega = canal ativo aqui E habilitado pelo usuário em
 * `notification_preferences` E fora do Não Perturbe. Este módulo só responde à
 * primeira parte; as demais seguem em `dispatch-notification-queue/notification-channels.ts`.
 *
 * Regras:
 *  - linha ausente = canal ativo (comportamento anterior à tabela, sem regressão);
 *  - falha ao ler o catálogo = canal ativo: um catálogo fora do ar nunca pode
 *    calar notificação (fail-open), o erro vai para o log;
 *  - só `name` e `is_active` são lidos; `config` nunca sai do banco.
 *
 * Os rótulos e o catálogo da tela ficam em `src/lib/notification-channel-catalog.ts`.
 */
export type CanalCatalogo = "email" | "push" | "whatsapp" | "sms";

export interface LinhaCanal {
  name: string;
  is_active: boolean | null;
}

/** Subconjunto do client do Supabase que este módulo usa (facilita o teste). */
export interface ClienteCanais {
  from(tabela: "notification_channels"): {
    select(colunas: string): PromiseLike<{ data: LinhaCanal[] | null; error: { message: string } | null }>;
  };
}

export const CACHE_CANAIS_MS = 60_000;

/** `false` só quando existe linha explicitamente desligada para o canal. */
export function canalAtivoNoCatalogo(linhas: readonly LinhaCanal[], canal: CanalCatalogo): boolean {
  const linha = linhas.find((l) => l.name === canal);
  return linha ? linha.is_active !== false : true;
}

let cache: { linhas: LinhaCanal[]; ate: number } | null = null;

export function limparCacheDeCanais(): void {
  cache = null;
}

export async function carregarCatalogoDeCanais(
  cliente: ClienteCanais,
  agora: number = Date.now(),
): Promise<LinhaCanal[]> {
  if (cache && cache.ate > agora) return cache.linhas;
  try {
    const { data, error } = await cliente.from("notification_channels").select("name, is_active");
    if (error) throw new Error(error.message);
    const linhas = data ?? [];
    cache = { linhas, ate: agora + CACHE_CANAIS_MS };
    return linhas;
  } catch (erro) {
    console.error("[notification-channel-catalog] catalogo indisponivel, canais seguem ativos", erro);
    return [];
  }
}

export async function canalAtivo(
  cliente: ClienteCanais,
  canal: CanalCatalogo,
  agora: number = Date.now(),
): Promise<boolean> {
  return canalAtivoNoCatalogo(await carregarCatalogoDeCanais(cliente, agora), canal);
}
