/**
 * useGlobalSearch — Hook that encapsulates all search logic for GlobalSearchPalette.
 * (REFATORADO para SOLID/Clean Code)
 */
import { toast } from 'sonner';
import { ERRO_CADASTRO_DE_CORES, fetchProdutosForaDaPaleta } from '@/lib/external-db/color-cadastro';
import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { useDebounce } from '@/hooks/useDebounce';
import { useSearch } from '@/hooks/useSearch';
import { useContextualSuggestions } from '@/hooks/useContextualSuggestions';
import { supabase } from '@/integrations/supabase/client';
import { searchCache } from './searchCache';
import { usePopularSearchItems, type PopularProduct } from '@/hooks/search/usePopularSearchItems';
import { useVoiceSearchAction } from '@/hooks/search/useVoiceSearchAction';
import Fuse from 'fuse.js';
import { createProductFuseOptions, rankProductSearchResults } from '@/utils/product-search';
import type { PromobrindProduct } from '@/lib/external-db';
import { clientDetailPath } from '@/routes/clientRoutes';
import { useProductsContextSafe } from '@/contexts/ProductsContextDef';
import { applySellerScope } from '@/lib/auth/apply-seller-scope';
import { useSellerScopeFilter, type SellerScopeFilter } from '@/lib/auth/visibility-scope';
import type { Product } from '@/types/product-catalog';

export type SearchResultType =
  | 'product'
  | 'client'
  | 'quote'
  | 'order'
  | 'collection'
  | 'kit'
  | 'mockup'
  | 'art_file'
  | 'cart_template'
  | 'reminder'
  | 'conversation'
  | 'magic_up'
  | 'category'
  | 'component'
  | 'media';

export interface SearchResult {
  id: string;
  title: string;
  subtitle?: string;
  type: SearchResultType;
  href: string;
  metadata?: Record<string, unknown>;
}

export interface SearchIntent {
  type: SearchResultType | 'mixed';
  entities?: SearchResultType[];
  filters: {
    category?: string;
    color?: string;
    material?: string;
    priceRange?: 'low' | 'medium' | 'high';
    status?: string;
    clientName?: string;
    dateRange?: 'today' | 'week' | 'month' | 'year';
  };
  keywords: string[];
  originalQuery: string;
}

function createDefaultIntent(searchQuery: string): SearchIntent {
  return {
    type: 'mixed',
    filters: {},
    keywords: searchQuery.split(' ').filter((word) => word.length > 2),
    originalQuery: searchQuery,
  };
}

const SEMANTIC_SEARCH_TIMEOUT_MS = 8000;

function normalizeSearchTerm(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

type AbortRef = { current: AbortController | null };

/** Cancela a busca em voo para que nenhuma resposta atrasada repovoe a lista. */
function cancelPendingSearch(ref: AbortRef): void {
  ref.current?.abort();
  ref.current = null;
}

function isShortQuery(searchQuery: string): boolean {
  return !searchQuery.trim() || searchQuery.length < 3;
}

/** Corre a chamada semântica contra o prazo, sem deixar timer solto. */
function createTimedSearch(
  searchQuery: string,
  controller: AbortController,
  sellerScope: SellerScopeFilter,
) {
  const request = requestSemanticSearch(searchQuery, controller.signal, sellerScope);
  void request.catch(() => undefined);
  let timedOut = false;
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
      resolve(null);
    }, SEMANTIC_SEARCH_TIMEOUT_MS);
  });
  return {
    didTimeOut: () => timedOut,
    clear: () => {
      if (timeoutId) clearTimeout(timeoutId);
    },
    result: Promise.race([request, timeout]),
  };
}

/** Consultar produto e cliente não depende da IA: só a intenção depende. */
async function searchCatalogWithoutIntent(
  searchQuery: string,
  sellerScope: SellerScopeFilter,
): Promise<{ intent: SearchIntent; results: SearchResult[] } | null> {
  try {
    const intent = createDefaultIntent(searchQuery);
    const remote = await searchByIntent(intent, searchQuery, sellerScope);
    return remote.length ? { intent, results: remote } : null;
  } catch (fallbackError: unknown) {
    console.error('Search fallback error:', fallbackError);
    return null;
  }
}

/** Catálogo já carregado: última linha de defesa quando a busca semântica cai. */
export function createLocalSearchFallback(
  searchQuery: string,
  products: Product[] | undefined,
): SearchResult[] {
  const term = normalizeSearchTerm(searchQuery);
  if (!term || !products?.length) return [];
  return products
    .filter((product) => {
      const haystack = [product.name, product.sku, product.category_name ?? product.category?.name ?? '']
        .map((value) => normalizeSearchTerm(String(value ?? '')))
        .join(' ');
      return haystack.includes(term);
    })
    .slice(0, 20)
    .map((product) => ({
      id: product.id,
      title: product.name,
      subtitle: `SKU: ${product.sku} • ${product.category_name || 'Catálogo local'}`,
      type: 'product' as const,
      href: `/produto/${product.id}`,
    }));
}

function resolveSearchIntent(response: unknown, searchQuery: string): SearchIntent {
  const fallback = createDefaultIntent(searchQuery);
  if (!response || typeof response !== 'object') return fallback;
  const candidate = response as { success?: boolean; intent?: SearchIntent };
  return candidate.success && candidate.intent ? candidate.intent : fallback;
}

export async function searchByIntent(
  intent: SearchIntent,
  searchQuery: string,
  sellerScope: SellerScopeFilter = { scope: 'all', userId: null },
) {
  const results: SearchResult[] = [];
  const wants = (type: SearchResultType) => intent.type === type || intent.type === 'mixed';
  // Categorias sem dependência entre si: uma ida ao banco por grupo, em paralelo.
  const others: Promise<SearchResult[]>[] = [];
  if (wants('quote')) others.push(executeQuoteSearch(intent, sellerScope));
  if (wants('order')) others.push(executeOrderSearch(intent));
  if (wants('collection')) others.push(executeCollectionSearch(intent));
  if (wants('kit')) others.push(executeKitSearch(intent));
  if (wants('mockup')) others.push(executeMockupSearch(intent));
  if (wants('art_file')) others.push(executeArtFileSearch(intent));
  if (wants('reminder')) others.push(executeReminderSearch(intent));
  if (wants('cart_template')) others.push(executeCartTemplateSearch(intent));
  if (wants('category')) others.push(executeCategorySearch(intent));
  if (wants('component')) others.push(executeComponentSearch(intent));
  if (wants('media')) others.push(executeMediaSearch(intent));
  if (wants('magic_up')) others.push(executeMagicUpSearch(intent));
  const [products, clients, ...rest] = await Promise.all([
    wants('product') ? executeProductSearch(intent, searchQuery) : Promise.resolve([]),
    wants('client') ? executeClientSearch(intent) : Promise.resolve([]),
    ...others,
  ]);
  results.push(...products, ...clients, ...rest.flat());
  return results;
}

async function requestSemanticSearch(
  searchQuery: string,
  signal: AbortSignal,
  sellerScope: SellerScopeFilter,
) {
  const { data, error } = await supabase.functions.invoke('semantic-search', {
    body: { query: searchQuery },
    signal,
  });
  if (error) throw error;
  if (signal.aborted) return null;
  const intent = resolveSearchIntent(data, searchQuery);
  return { intent, results: await searchByIntent(intent, searchQuery, sellerScope) };
}

type QuickSuggestion = { label: string };

function useVoiceSearchShortcut(setVoiceOverlayOpen: Dispatch<SetStateAction<boolean>>) {
  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (event.key === 'V' && (event.metaKey || event.ctrlKey) && event.shiftKey) {
        event.preventDefault();
        setVoiceOverlayOpen(true);
      }
    };
    document.addEventListener('keydown', handleShortcut);
    return () => document.removeEventListener('keydown', handleShortcut);
  }, [setVoiceOverlayOpen]);
}

/** Lista vazia estavel: `?? []` cria referencia nova a cada render e refaz o efeito de sugestao. */
const EMPTY_POPULAR_PRODUCTS: ReadonlyArray<PopularProduct> = [];

/** Sugestao de completar a busca; `name` e o proprio termo, `hint` o dado real de apoio. */
export interface TypingSuggestion {
  term: string;
  label: string;
  hint?: string;
}

/** Junta historico, atalhos e produtos vistos em sugestoes unicas, na ordem em que aparecem. */
export function completarTermo(
  lowerQuery: string,
  history: readonly string[],
  quickSuggestions: ReadonlyArray<QuickSuggestion>,
  popularProducts: ReadonlyArray<PopularProduct>,
): TypingSuggestion[] {
  const matches = new Map<string, TypingSuggestion>();
  const adicionar = (term: string, label: string, hint?: string) => {
    if (!term.trim() || matches.has(term.toLowerCase())) return;
    matches.set(term.toLowerCase(), { term, label, hint });
  };
  history.forEach((term) => {
    if (term.toLowerCase().startsWith(lowerQuery)) adicionar(term, term);
  });
  quickSuggestions.forEach((suggestion) => {
    if (suggestion.label.toLowerCase().includes(lowerQuery)) adicionar(suggestion.label, suggestion.label);
  });
  // Produtos realmente vistos pelos clientes: completa o termo com o nome real.
  popularProducts.forEach((product) => {
    if (product.name?.toLowerCase().includes(lowerQuery)) {
      adicionar(product.name, product.name, product.sku ? `SKU ${product.sku}` : undefined);
    }
  });
  return Array.from(matches.values()).slice(0, 5);
}

function useTypingSuggestions(
  query: string,
  history: string[],
  quickSuggestions: QuickSuggestion[],
  popularProducts: ReadonlyArray<PopularProduct>,
): TypingSuggestion[] {
  // Derivado do termo, sem estado: com `useState` a lista trocava de identidade a
  // cada render e o consumidor entrava em laco.
  return useMemo(() => {
    const lowerQuery = query.trim().toLowerCase();
    if (lowerQuery.length < 2) return [];
    return completarTermo(lowerQuery, history, quickSuggestions, popularProducts);
  }, [query, history, quickSuggestions, popularProducts]);
}

function useSemanticSearch(query: string) {
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isAIProcessing, setIsAIProcessing] = useState(false);
  const [searchIntent, setSearchIntent] = useState<SearchIntent | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const debouncedQuery = useDebounce(query, 500);
  const productsContext = useProductsContextSafe();
  const localProductsRef = useRef<Product[]>([]);
  localProductsRef.current = productsContext?.products ?? [];
  const sellerScopeRef = useRef<SellerScopeFilter>({ scope: 'all', userId: null });
  sellerScopeRef.current = useSellerScopeFilter();
  useEffect(() => () => abortRef.current?.abort(), []);
  const performSearch = useCallback(async (searchQuery: string) => {
    if (isShortQuery(searchQuery)) {
      // Sem isso, a consulta remota iniciada na falha da IA retorna depois e
      // repovoa a lista de uma busca que ja foi apagada.
      cancelPendingSearch(abortRef);
      setResults([]);
      setSearchIntent(null);
      setIsSearching(false);
      setIsAIProcessing(false);
      return;
    }
    const tentarDeNovo = () => { void performSearch(searchQuery); };
    const cached = searchCache.get(searchQuery);
    if (cached) {
      await publicarNaPaleta(cached, tentarDeNovo, setResults);
      setSearchIntent(createDefaultIntent(searchQuery));
      setIsSearching(false);
      setIsAIProcessing(false);
      return;
    }
    cancelPendingSearch(abortRef);
    const controller = new AbortController();
    abortRef.current = controller;
    const timed = createTimedSearch(searchQuery, controller, sellerScopeRef.current);
    // Mostra já o catálogo em memória e, se os serviços de catálogo e CRM
    // estiverem no ar, troca pelo resultado completo.
    const applyFallback = async () => {
      const local = createLocalSearchFallback(searchQuery, localProductsRef.current);
      // Vazio é resposta válida: o resultado anterior não pode sobreviver aqui,
      // senão o estado vazio não aparece e Ctrl+Enter abre o produto errado.
      setSearchIntent(local.length ? createDefaultIntent(searchQuery) : null);
      const vigente = () => abortRef.current === controller;
      await publicarNaPaleta(local, tentarDeNovo, setResults, vigente);
      const upgraded = await searchCatalogWithoutIntent(searchQuery, sellerScopeRef.current);
      if (!upgraded || abortRef.current !== controller) return;
      setSearchIntent(upgraded.intent);
      await publicarNaPaleta(upgraded.results, tentarDeNovo, setResults);
    };
    setIsSearching(true);
    setIsAIProcessing(true);
    try {
      const response = await timed.result;
      if (abortRef.current !== controller) return;
      if (!response) {
        void applyFallback();
        return;
      }
      setIsAIProcessing(false);
      setSearchIntent(response.intent);
      const vigente = () => abortRef.current === controller;
      await publicarNaPaleta(response.results, tentarDeNovo, setResults, vigente);
      searchCache.set(searchQuery, response.results);
    } catch (error: unknown) {
      const aborted = error instanceof Error && error.name === 'AbortError';
      if (!aborted) console.error('Search error:', error);
      // Aborto causado por uma busca mais nova não é falha: quem assumiu responde.
      if (aborted && !timed.didTimeOut()) return;
      void applyFallback();
    } finally {
      timed.clear();
      setIsSearching(false);
      setIsAIProcessing(false);
    }
  }, []);
  useEffect(() => {
    // Apagar o termo passa por aqui também, para limpar o resultado anterior.
    void performSearch(debouncedQuery);
  }, [debouncedQuery, performSearch]);
  const groupedResults = useMemo(() => {
    const groups: Record<string, SearchResult[]> = {};
    results.forEach((result) => (groups[result.type] ||= []).push(result));
    return groups;
  }, [results]);
  return { results, setResults, groupedResults, isSearching, isAIProcessing, searchIntent };
}

interface GlobalSearchActionContext {
  query: string;
  setQuery: Dispatch<SetStateAction<string>>;
  setOpen: Dispatch<SetStateAction<boolean>>;
  setVoiceOverlayOpen: Dispatch<SetStateAction<boolean>>;
  addToHistory: (term: string) => void;
  removeFromHistory: (term: string) => void;
}

function useGlobalSearchActions({
  query,
  setQuery,
  setOpen,
  setVoiceOverlayOpen,
  addToHistory,
  removeFromHistory,
}: GlobalSearchActionContext) {
  const navigate = useNavigate();
  const handleSelect = useCallback(
    (href: string) => {
      if (query.trim()) addToHistory(query.trim());
      setOpen(false);
      if (href) navigate(href);
    },
    [addToHistory, navigate, query, setOpen],
  );
  const handleSuggestionClick = useCallback((term: string) => setQuery(term), [setQuery]);
  const handleRemoveFromHistory = useCallback(
    (term: string) => removeFromHistory(term),
    [removeFromHistory],
  );
  const handleOpenVoiceOverlay = useCallback(
    () => setVoiceOverlayOpen(true),
    [setVoiceOverlayOpen],
  );
  const handleCloseVoiceOverlay = useCallback(
    () => setVoiceOverlayOpen(false),
    [setVoiceOverlayOpen],
  );
  return {
    handleSelect,
    handleSuggestionClick,
    handleRemoveFromHistory,
    handleOpenVoiceOverlay,
    handleCloseVoiceOverlay,
  };
}

export function useGlobalSearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [voiceOverlayOpen, setVoiceOverlayOpen] = useState(false);
  const search = useSemanticSearch(query);
  const { history, quickSuggestions, addToHistory, removeFromHistory } = useSearch();
  const { suggestions: contextualSuggestions, routeContext } = useContextualSuggestions({
    searchQuery: query,
  });
  // Carrega ao abrir a paleta: as sugestoes de digitacao usam a mesma lista.
  const popularProducts = usePopularSearchItems(open).data ?? EMPTY_POPULAR_PRODUCTS;
  const typingSuggestions = useTypingSuggestions(query, history, quickSuggestions, popularProducts);
  const { handleVoiceAction } = useVoiceSearchAction(
    setOpen,
    setVoiceOverlayOpen,
    setQuery,
    search.setResults,
  );
  const actions = useGlobalSearchActions({
    query,
    setQuery,
    setOpen,
    setVoiceOverlayOpen,
    addToHistory,
    removeFromHistory,
  });
  useVoiceSearchShortcut(setVoiceOverlayOpen);
  return {
    open,
    setOpen,
    query,
    setQuery,
    results: search.results,
    groupedResults: search.groupedResults,
    isSearching: search.isSearching,
    isAIProcessing: search.isAIProcessing,
    searchIntent: search.searchIntent,
    popularProducts,
    typingSuggestions,
    voiceOverlayOpen,
    handleVoiceAction,
    setVoiceOverlayOpen,
    contextualSuggestions,
    history,
    quickSuggestions,
    routeContext,
    ...actions,
  };
}

// ── Private Helpers ──

async function executeProductSearch(
  intent: SearchIntent,
  searchQuery: string,
): Promise<SearchResult[]> {
  try {
    const { fetchPromobrindProducts } = await import('@/lib/external-db');
    const { dedupeById } = await import('@/utils/product-search');
    const productQuery = intent.keywords.join(' ') || searchQuery;

    const [prefixData, broadData] = await Promise.all([
      fetchPromobrindProducts({ filters: { _name_prefix: productQuery }, limit: 100 }),
      fetchPromobrindProducts({ search: productQuery, limit: 100 }),
    ]);

    let filteredProducts = dedupeById([...prefixData, ...broadData]);

    if (intent.filters.category) {
      const cat = intent.filters.category.toLowerCase();
      filteredProducts = filteredProducts.filter((p) =>
        p.category_name?.toLowerCase().includes(cat),
      );
    }

    const fuse = new Fuse(filteredProducts, createProductFuseOptions<PromobrindProduct>());
    return rankProductSearchResults(filteredProducts, productQuery, fuse).map((p) => ({
      id: p.id,
      title: p.name,
      subtitle: `SKU: ${p.sku} • ${p.category_name || 'Catálogo'}`,
      type: 'product',
      href: `/produto/${p.id}`,
    }));
  } catch (error) {
    if (error instanceof Error && error.message === ERRO_CADASTRO_DE_CORES) toast.error(error.message);
    return [];
  }
}

/** E408: produto fora da paleta não sai na busca; sem a lista, o erro é avisado. */
async function resultadosNaPaleta(
  lista: SearchResult[],
  tentarDeNovo: () => void,
): Promise<SearchResult[]> {
  if (!lista.some((item) => item.type === 'product')) return lista;
  try {
    const fora = await fetchProdutosForaDaPaleta();
    return lista.filter((item) => item.type !== 'product' || !fora.has(item.id));
  } catch {
    toast.error(ERRO_CADASTRO_DE_CORES, {
      action: { label: 'Tentar de novo', onClick: tentarDeNovo },
    });
    return lista.filter((item) => item.type !== 'product');
  }
}

/** Publica só o que está na paleta, e só se a busca ainda for a vigente. */
async function publicarNaPaleta(
  lista: SearchResult[],
  tentarDeNovo: () => void,
  publicar: (visiveis: SearchResult[]) => void,
  vigente: () => boolean = () => true,
): Promise<void> {
  const visiveis = await resultadosNaPaleta(lista, tentarDeNovo);
  if (vigente()) publicar(visiveis);
}

export async function executeClientSearch(intent: SearchIntent): Promise<SearchResult[]> {
  try {
    // O `search` genérico do CRM é negado para vendedor e agente; o contrato
    // fechado `quote_directory` é o único liberado e exige termo com 2+
    // caracteres, então o corte abaixo evita uma ida ao Edge que voltaria 403.
    const { fetchQuoteDirectoryCompanies } = await import('@/lib/crm-db');
    const searchTerm = (intent.filters.clientName || intent.keywords.join(' ')).trim();
    if (searchTerm.length < 2) return [];

    const companies = await fetchQuoteDirectoryCompanies({ term: searchTerm, limit: 5 });
    return companies.map((c) => ({
      id: c.id,
      title: c.nome_fantasia || c.razao_social,
      subtitle: c.ramo_atividade || 'Empresa',
      type: 'client',
      href: clientDetailPath(c.id),
    }));
  } catch {
    return [];
  }
}

/**
 * Termo para busca textual no PostgREST. Vírgula e parêntese fecham o filtro
 * `.or(...)` e `%` vira curinga: todos são reduzidos a espaço.
 */
function textSearchTerm(intent: SearchIntent, searchQuery?: string): string {
  return (intent.keywords.join(' ') || intent.filters.clientName || intent.originalQuery || searchQuery || '')
    .replace(/[,()%*]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

export async function executeQuoteSearch(
  intent: SearchIntent,
  sellerScope: SellerScopeFilter = { scope: 'all', userId: null },
): Promise<SearchResult[]> {
  const term = textSearchTerm(intent);
  if (term.length < 2) return [];
  try {
    // Gate seller-scope: vendedor só enxerga os próprios orçamentos. O RLS já
    // barra as linhas alheias; o filtro evita varrer a tabela inteira a cada tecla.
    const { data, error } = await applySellerScope(
      supabase
        .from('quotes')
        .select('id, quote_number, client_name, status, total')
        .or(`quote_number.ilike.%${term}%,client_name.ilike.%${term}%`)
        .order('created_at', { ascending: false }),
      sellerScope,
    ).limit(5);
    if (error) throw error;
    return (data ?? []).map((row) => ({
      id: String(row.id),
      title: row.quote_number ? `Orçamento ${row.quote_number}` : 'Orçamento',
      subtitle: [row.client_name, row.status].filter(Boolean).join(' • ') || 'Orçamento',
      type: 'quote' as const,
      href: `/orcamentos/${row.id}`,
    }));
  } catch {
    return [];
  }
}

export async function executeOrderSearch(intent: SearchIntent): Promise<SearchResult[]> {
  const term = textSearchTerm(intent);
  if (term.length < 2) return [];
  try {
    const { data, error } = await supabase
      .from('sicoob_orders')
      .select('id, order_number, status')
      .ilike('order_number', `%${term}%`)
      .order('created_at', { ascending: false })
      .limit(5);
    if (error) throw error;
    return (data ?? []).map((row) => ({
      id: String(row.id),
      title: row.order_number ? `Pedido ${row.order_number}` : 'Pedido',
      subtitle: row.status || 'Pedido',
      type: 'order' as const,
      href: `/sicoob/pedidos/${row.id}`,
    }));
  } catch {
    return [];
  }
}

export async function executeCollectionSearch(intent: SearchIntent): Promise<SearchResult[]> {
  const term = textSearchTerm(intent);
  if (term.length < 2) return [];
  try {
    const { data, error } = await supabase
      .from('collections')
      .select('id, name, description, is_public')
      .ilike('name', `%${term}%`)
      .order('created_at', { ascending: false })
      .limit(5);
    if (error) throw error;
    return (data ?? []).map((row) => ({
      id: String(row.id),
      title: row.name || 'Coleção',
      subtitle: row.description || (row.is_public ? 'Coleção pública' : 'Coleção'),
      type: 'collection' as const,
      href: `/colecoes/${row.id}`,
    }));
  } catch {
    return [];
  }
}

export async function executeKitSearch(intent: SearchIntent): Promise<SearchResult[]> {
  const term = textSearchTerm(intent);
  if (term.length < 2) return [];
  try {
    const { data, error } = await supabase
      .from('custom_kits')
      .select('id, name, status')
      .ilike('name', `%${term}%`)
      .order('updated_at', { ascending: false })
      .limit(5);
    if (error) throw error;
    return (data ?? []).map((row) => ({
      id: String(row.id),
      title: row.name || 'Kit',
      subtitle: row.status || 'Kit personalizado',
      type: 'kit' as const,
      href: '/meus-kits',
    }));
  } catch {
    return [];
  }
}

export async function executeMockupSearch(intent: SearchIntent): Promise<SearchResult[]> {
  const term = textSearchTerm(intent);
  if (term.length < 2) return [];
  try {
    const { data, error } = await supabase
      .from('generated_mockups')
      .select('id, product_name, created_at')
      .ilike('product_name', `%${term}%`)
      .order('created_at', { ascending: false })
      .limit(5);
    if (error) throw error;
    return (data ?? []).map((row) => ({
      id: String(row.id),
      title: row.product_name || 'Mockup',
      subtitle: 'Mockup gerado',
      type: 'mockup' as const,
      href: '/mockups/historico',
    }));
  } catch {
    return [];
  }
}

export async function executeArtFileSearch(intent: SearchIntent): Promise<SearchResult[]> {
  const term = textSearchTerm(intent);
  if (term.length < 2) return [];
  try {
    const { data, error } = await supabase
      .from('art_file_attachments')
      .select('id, original_name, quote_id, status')
      .ilike('original_name', `%${term}%`)
      .order('created_at', { ascending: false })
      .limit(5);
    if (error) throw error;
    return (data ?? []).map((row) => ({
      id: String(row.id),
      title: row.original_name || 'Arquivo de arte',
      subtitle: row.status ? `Arte • ${row.status}` : 'Arte',
      type: 'art_file' as const,
      // Com orçamento vinculado a arte pertence à tela daquele orçamento.
      href: row.quote_id ? `/orcamentos/${row.quote_id}` : '/gestor/marketing/artes',
    }));
  } catch {
    return [];
  }
}

export async function executeReminderSearch(intent: SearchIntent): Promise<SearchResult[]> {
  const term = textSearchTerm(intent);
  if (term.length < 2) return [];
  try {
    const { data, error } = await supabase
      .from('follow_up_reminders')
      .select('id, title, quote_id, scheduled_for, is_completed')
      .ilike('title', `%${term}%`)
      .order('scheduled_for', { ascending: false })
      .limit(5);
    if (error) throw error;
    return (data ?? []).map((row) => ({
      id: String(row.id),
      title: row.title || 'Lembrete',
      subtitle: row.is_completed ? 'Lembrete concluído' : 'Lembrete de follow-up',
      type: 'reminder' as const,
      href: row.quote_id ? `/orcamentos/${row.quote_id}` : '/orcamentos',
    }));
  } catch {
    return [];
  }
}

export async function executeCartTemplateSearch(intent: SearchIntent): Promise<SearchResult[]> {
  const term = textSearchTerm(intent);
  if (term.length < 2) return [];
  try {
    const { data, error } = await supabase
      .from('cart_templates')
      .select('id, name, description')
      .ilike('name', `%${term}%`)
      .order('updated_at', { ascending: false })
      .limit(5);
    if (error) throw error;
    return (data ?? []).map((row) => ({
      id: String(row.id),
      title: row.name || 'Template de carrinho',
      subtitle: row.description || 'Template de carrinho',
      type: 'cart_template' as const,
      href: '/carrinhos',
    }));
  } catch {
    return [];
  }
}

export async function executeCategorySearch(intent: SearchIntent): Promise<SearchResult[]> {
  const term = textSearchTerm(intent);
  if (term.length < 2) return [];
  try {
    const { data, error } = await supabase
      .from('product_categories')
      .select('id, name, slug')
      .ilike('name', `%${term}%`)
      .eq('is_active', true)
      .is('deleted_at', null)
      .order('sort_order', { ascending: true })
      .limit(5);
    if (error) throw error;
    return (data ?? []).map((row) => ({
      id: String(row.id),
      title: row.name || 'Categoria',
      subtitle: 'Categoria do catálogo',
      type: 'category' as const,
      href: `/produtos?search=${encodeURIComponent(row.name || '')}`,
    }));
  } catch {
    return [];
  }
}

export async function executeComponentSearch(intent: SearchIntent): Promise<SearchResult[]> {
  const term = textSearchTerm(intent);
  if (term.length < 2) return [];
  try {
    const { data, error } = await supabase
      .from('product_components')
      .select('id, component_name, product_id')
      .ilike('component_name', `%${term}%`)
      .is('deleted_at', null)
      .order('sort_order', { ascending: true })
      .limit(5);
    if (error) throw error;
    return (data ?? []).map((row) => ({
      id: String(row.id),
      title: row.component_name || 'Componente',
      subtitle: 'Componente de produto',
      type: 'component' as const,
      href: `/produto/${row.product_id}`,
    }));
  } catch {
    return [];
  }
}

export async function executeMediaSearch(intent: SearchIntent): Promise<SearchResult[]> {
  const term = textSearchTerm(intent);
  if (term.length < 2) return [];
  try {
    const { data, error } = await supabase
      .from('component_media')
      .select('id, title, product_id')
      .ilike('title', `%${term}%`)
      .order('created_at', { ascending: false })
      .limit(5);
    if (error) throw error;
    return (data ?? []).map((row) => ({
      id: String(row.id),
      title: row.title || 'Mídia',
      subtitle: 'Mídia do produto',
      type: 'media' as const,
      href: `/produto/${row.product_id}`,
    }));
  } catch {
    return [];
  }
}

export async function executeMagicUpSearch(intent: SearchIntent): Promise<SearchResult[]> {
  const term = textSearchTerm(intent);
  if (term.length < 2) return [];
  try {
    const { data, error } = await supabase
      .from('magic_up_campaigns')
      .select('id, title, client_name, status')
      .ilike('title', `%${term}%`)
      .order('created_at', { ascending: false })
      .limit(5);
    if (error) throw error;
    return (data ?? []).map((row) => ({
      id: String(row.id),
      title: row.title || 'Campanha Magic Up',
      subtitle: [row.client_name, row.status].filter(Boolean).join(' • ') || 'Magic Up',
      type: 'magic_up' as const,
      href: '/magic-up',
    }));
  } catch {
    return [];
  }
}