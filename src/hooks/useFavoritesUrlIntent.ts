/**
 * useFavoritesUrlIntent
 * --------------------------------------------------------------
 * Lê o que o link de entrada pede para /favoritos. Hoje quem gera esses links é
 * a notificação de queda de preço (`favorites-watcher` → `/favoritos?filter=drops`),
 * que até agora caía na lista normal porque a tela ignorava a query string.
 *
 * A intenção é lida UMA vez, na montagem: se o usuário desligar o filtro depois,
 * a tela não volta a ligá-lo. O parâmetro é removido da URL em seguida, para que
 * um recarregar da página não reaplique a intenção já consumida.
 */
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

export interface FavoritesUrlIntent {
  /** `?filter=drops` — abrir já filtrando por queda de preço. */
  onlyPriceDrops: boolean;
  /** `?list=<uuid>` — abrir numa lista específica. */
  listId: string | null;
}

export const INTENCAO_VAZIA: FavoritesUrlIntent = { onlyPriceDrops: false, listId: null };

export function lerIntencaoDeFavoritos(search: string): FavoritesUrlIntent {
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(search);
  } catch {
    return INTENCAO_VAZIA;
  }
  const listId = params.get('list');
  return {
    onlyPriceDrops: params.get('filter') === 'drops',
    listId: listId && listId.trim() ? listId.trim() : null,
  };
}

export function useFavoritesUrlIntent(): FavoritesUrlIntent {
  const location = useLocation();
  const navigate = useNavigate();
  const [intent] = useState<FavoritesUrlIntent>(() => lerIntencaoDeFavoritos(location.search));

  // A intenção já foi consumida pelo estado inicial da tela: limpa a URL uma vez.
  const jaLimpou = useRef(false);
  useEffect(() => {
    if (jaLimpou.current) return;
    if (!intent.onlyPriceDrops && !intent.listId) return;
    jaLimpou.current = true;
    const params = new URLSearchParams(location.search);
    params.delete('filter');
    params.delete('list');
    const resto = params.toString();
    navigate(`${location.pathname}${resto ? `?${resto}` : ''}`, { replace: true });
  }, [intent, location.pathname, location.search, navigate]);

  return intent;
}
