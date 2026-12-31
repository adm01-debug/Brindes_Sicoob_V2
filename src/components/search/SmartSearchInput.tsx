/**
 * SmartSearchInput — busca com autocomplete, voz e navegação por teclado.
 */
import {
  type Dispatch,
  type KeyboardEvent,
  type RefObject,
  type SetStateAction,
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Clock, Loader2, Search, TrendingUp, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useDebounce } from '@/hooks/useDebounce';
import { usePopularSearchItems, type PopularProduct } from '@/hooks/search/usePopularSearchItems';
import { useSearch, type SearchResult } from '@/hooks/useSearch';
import { completarTermo } from './useGlobalSearch';
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition';
import { cn } from '@/lib/utils';
import { GroupedSearchResults } from './SearchResultGroups';

interface SmartSearchInputProps {
  placeholder?: string;
  onSelect?: (result: SearchResult) => void;
  onSearch?: (query: string) => void;
  className?: string;
  autoFocus?: boolean;
  historyScope?: string;
}

type QuickSuggestion = { label: string; icon: string };

const EMPTY_POPULAR_PRODUCTS: ReadonlyArray<PopularProduct> = [];

interface SearchDropdownProps {
  query: string;
  suggestions: SearchResult[];
  quickSuggestions: QuickSuggestion[];
  history: string[];
  /** Produtos que casam com o que foi digitado e que o cliente abriu de verdade. */
  matchingProducts: PopularProduct[];
  selectedIndex: number;
  isSearching: boolean;
  onSelect: (result: SearchResult) => void;
  onHover: Dispatch<SetStateAction<number>>;
  onSubmit: (query: string) => void;
  onAddHistory: (term: string) => void;
  onRemoveHistory: (term: string) => void;
  onClearHistory: () => void;
}

function useSearchingIndicator(query: string): boolean {
  const [isSearching, setIsSearching] = useState(false);
  useEffect(() => {
    if (!query) {
      setIsSearching(false);
      return undefined;
    }
    setIsSearching(true);
    const timer = setTimeout(() => setIsSearching(false), 200);
    return () => clearTimeout(timer);
  }, [query]);
  return isSearching;
}

function useDismissOnOutsideClick(
  containerRef: RefObject<HTMLDivElement>,
  setIsFocused: Dispatch<SetStateAction<boolean>>,
) {
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setIsFocused(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [containerRef, setIsFocused]);
}

function navigateToResult(
  navigate: ReturnType<typeof useNavigate>,
  result: SearchResult,
  setQuery: (query: string) => void,
) {
  const destinations: Partial<Record<SearchResult['type'], string>> = {
    product: `/produto/${result.id}`,
    category: `/?categoria=${result.id}`,
    supplier: `/?fornecedor=${result.id}`,
  };
  if (result.type === 'history') setQuery(result.label);
  navigate(destinations[result.type] ?? `/?search=${encodeURIComponent(result.label)}`);
}

interface SearchFieldProps {
  inputRef: RefObject<HTMLInputElement>;
  query: string;
  placeholder: string;
  autoFocus: boolean;
  isFocused: boolean;
  isListening: boolean;
  isSearching: boolean;
  showDropdown: boolean;
  /** Sugestão de autocompletar exibida como texto fantasma dentro do campo. */
  inlineCompletion?: string | null;
  onQueryChange: (query: string) => void;
  onFocus: () => void;
  onKeyDown: (event: KeyboardEvent) => void;
  onSubmit: () => void;
  onClear: () => void;
}

const SearchInputControl = forwardRef<HTMLDivElement, SearchFieldProps>(function SearchInputControl(
  props,
  ref,
) {
  const focusClass = props.isFocused
    ? 'border-primary shadow-[0_0_0_3px_hsl(var(--primary)/0.1)] ring-0'
    : 'hover:border-muted-foreground/40';
  return (
    <div ref={ref} className="group relative">
      <button
        type="button"
        className="absolute left-3 top-1/2 z-10 -translate-y-1/2 cursor-pointer border-none bg-transparent p-0 transition-colors hover:text-primary"
        onClick={props.onSubmit}
        tabIndex={-1}
        aria-label="Buscar"
      >
        <Search
          className={cn(
            'h-4 w-4 transition-colors duration-200',
            props.isFocused ? 'text-primary' : 'text-muted-foreground group-hover:text-primary',
          )}
        />
      </button>
      {props.inlineCompletion ? (
        <span
          data-testid="catalog-search-completion"
          aria-hidden="true"
          className="pointer-events-none absolute left-10 top-1/2 z-0 max-w-[calc(100%-5.5rem)] -translate-y-1/2 truncate pl-3 text-sm text-muted-foreground/70"
        >
          {props.inlineCompletion}
        </span>
      ) : null}
      <Input
        ref={props.inputRef}
        data-testid="catalog-search-input"
        type="text"
        value={props.query}
        onChange={(event) => props.onQueryChange(event.target.value)}
        onFocus={props.onFocus}
        onKeyDown={props.onKeyDown}
        placeholder={props.placeholder}
        autoFocus={props.autoFocus}
        aria-label="Campo de busca"
        aria-expanded={props.showDropdown}
        aria-haspopup="listbox"
        aria-autocomplete={props.inlineCompletion ? 'both' : 'list'}
        role="combobox"
        autoComplete="off"
        className={cn(
          'h-11 bg-background/80 pl-10 pr-20 backdrop-blur-sm transition-all duration-300 ease-out',
          props.inlineCompletion ? 'border-transparent bg-transparent' : 'border-muted-foreground/20',
          focusClass,
          props.isListening && 'animate-pulse ring-2 ring-primary ring-offset-2',
        )}
      />
      <SearchFieldActions
        query={props.query}
        isSearching={props.isSearching}
        onClear={props.onClear}
      />
    </div>
  );
});

function SearchField(props: SearchFieldProps) {
  return (
    <Tooltip delayDuration={400} open={props.isFocused ? false : undefined}>
      <TooltipTrigger asChild>
        <SearchInputControl {...props} />
      </TooltipTrigger>
      <TooltipContent side="bottom" className="border-border bg-card text-xs">
        Busca inteligente{' '}
        <kbd className="ml-1 rounded bg-muted px-1.5 py-0.5 font-mono text-[10px]">⌘K</kbd>
      </TooltipContent>
    </Tooltip>
  );
}

function SearchFieldActions({
  query,
  isSearching,
  onClear,
}: {
  query: string;
  isSearching: boolean;
  onClear: () => void;
}) {
  return (
    <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
      {isSearching && (
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
        >
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
        </motion.div>
      )}
      {query && (
        <Button
          variant="ghost"
          size="sm"
          className="h-7 w-7 p-0 hover:bg-destructive/10 hover:text-destructive"
          onClick={onClear}
          aria-label="Limpar busca"
        >
          <X className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
}

interface RecentSearchesProps {
  history: string[];
  onSubmit: (term: string) => void;
  onAdd: (term: string) => void;
  onRemove: (term: string) => void;
  onClear: () => void;
}

function RecentSearchHeader({ onClear }: { onClear: () => void }) {
  return (
    <div className="flex items-center justify-between px-2 py-1.5">
      <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <Clock className="h-3 w-3" />
        Buscas Recentes
      </span>
      <Button
        variant="ghost"
        size="sm"
        className="h-6 text-xs text-muted-foreground hover:text-destructive"
        onClick={(event) => {
          event.stopPropagation();
          onClear();
        }}
      >
        Limpar
      </Button>
    </div>
  );
}

function RecentSearchRow({
  term,
  index,
  onSubmit,
  onAdd,
  onRemove,
}: Omit<RecentSearchesProps, 'history' | 'onClear'> & { term: string; index: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.03 }}
      className="group flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 transition-colors hover:bg-muted"
      onClick={() => {
        onAdd(term);
        onSubmit(term);
      }}
    >
      <Clock className="h-4 w-4 text-muted-foreground" />
      <span className="flex-1 truncate text-sm">{term}</span>
      <Button
        variant="ghost"
        size="sm"
        className="h-6 w-6 p-0 opacity-0 transition-opacity group-hover:opacity-100"
        onClick={(event) => {
          event.stopPropagation();
          onRemove(term);
        }}
        aria-label={`Remover busca ${term}`}
      >
        <X className="h-3 w-3" />
      </Button>
    </motion.div>
  );
}

function RecentSearches({ history, onSubmit, onAdd, onRemove, onClear }: RecentSearchesProps) {
  if (history.length === 0) return null;
  return (
    <div className="p-2">
      <RecentSearchHeader onClear={onClear} />
      {history.slice(0, 5).map((term, index) => (
        <RecentSearchRow
          key={term}
          term={term}
          index={index}
          onSubmit={onSubmit}
          onAdd={onAdd}
          onRemove={onRemove}
        />
      ))}
    </div>
  );
}

/** Produto que o cliente abriu de verdade; completa o termo enquanto digita. */
function MatchingProducts({ products, onSubmit }: { products: PopularProduct[]; onSubmit: (term: string) => void }) {
  return (
    <div data-testid="sugestoes-produto" className="p-2">
      <div className="flex items-center gap-2 px-2 py-1.5 text-xs font-medium text-muted-foreground">
        <TrendingUp className="h-3 w-3" />
        Produtos com esse nome
      </div>
      {products.map((product) => (
        <button
          key={product.id}
          type="button"
          onClick={() => onSubmit(product.name)}
          className="flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-accent"
        >
          <span className="truncate">{product.name}</span>
          {product.sku ? <span className="shrink-0 text-xs text-muted-foreground">{product.sku}</span> : null}
        </button>
      ))}
    </div>
  );
}

function PopularSuggestions({
  suggestions,
  onSubmit,
}: {
  suggestions: QuickSuggestion[];
  onSubmit: (term: string) => void;
}) {
  return (
    <div className="p-2">
      <div className="flex items-center gap-2 px-2 py-1.5 text-xs font-medium text-muted-foreground">
        <TrendingUp className="h-3 w-3" />
        Sugestões Populares
      </div>
      <div className="flex flex-wrap gap-2 px-2 py-2">
        {suggestions.map((suggestion, index) => (
          <motion.div
            key={suggestion.label}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: index * 0.04 }}
          >
            <Badge
              variant="secondary"
              className="cursor-pointer transition-all duration-200 hover:scale-105 hover:bg-primary hover:text-primary-foreground"
              onClick={() => onSubmit(suggestion.label)}
            >
              {suggestion.icon} {suggestion.label}
            </Badge>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function EmptySearch({ query, onSubmit }: { query: string; onSubmit: (query: string) => void }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="p-8 text-center text-muted-foreground"
    >
      <Search className="mx-auto mb-2 h-8 w-8 opacity-30" />
      <p className="font-medium">
        Nenhum resultado para "<span className="text-foreground">{query}</span>"
      </p>
      <p className="mt-1.5 text-xs text-muted-foreground/70">
        Tente buscar por nome, SKU ou categoria
      </p>
      <Button variant="outline" size="sm" className="mt-3 text-xs" onClick={() => onSubmit(query)}>
        <Search className="mr-1.5 h-3 w-3" />
        Buscar "{query}" no catálogo completo
      </Button>
    </motion.div>
  );
}

function SearchDropdownContent(props: SearchDropdownProps) {
  if (props.query && props.suggestions.length > 0) {
    return (
      <GroupedSearchResults
        suggestions={props.suggestions}
        selectedIndex={props.selectedIndex}
        query={props.query}
        onSelect={props.onSelect}
        onHover={props.onHover}
      />
    );
  }
  if (!props.query) {
    return (
      <>
        <RecentSearches
          history={props.history}
          onSubmit={props.onSubmit}
          onAdd={props.onAddHistory}
          onRemove={props.onRemoveHistory}
          onClear={props.onClearHistory}
        />
        <Separator className="opacity-50" />
        {props.matchingProducts.length > 0 ? (
          <MatchingProducts products={props.matchingProducts} onSubmit={props.onSubmit} />
        ) : (
          <PopularSuggestions suggestions={props.quickSuggestions} onSubmit={props.onSubmit} />
        )}
      </>
    );
  }
  if (props.isSearching) return null;
  if (props.matchingProducts.length > 0) {
    return <MatchingProducts products={props.matchingProducts} onSubmit={props.onSubmit} />;
  }
  return <EmptySearch query={props.query} onSubmit={props.onSubmit} />;
}

function KeyboardHints() {
  return (
    <div className="flex items-center justify-between border-t border-border/50 bg-muted/30 px-3 py-1.5 text-[10px] text-muted-foreground/70">
      <div className="flex items-center gap-3">
        <span>
          <kbd className="rounded bg-muted px-1 py-0.5 font-mono text-[9px]">↑↓</kbd> navegar
        </span>
        <span>
          <kbd className="rounded bg-muted px-1 py-0.5 font-mono text-[9px]">Tab</kbd> completar
        </span>
        <span>
          <kbd className="rounded bg-muted px-1 py-0.5 font-mono text-[9px]">Enter</kbd> selecionar
        </span>
        <span>
          <kbd className="rounded bg-muted px-1 py-0.5 font-mono text-[9px]">Esc</kbd> fechar
        </span>
      </div>
      <span className="flex items-center gap-1">
        <kbd className="rounded bg-muted px-1 py-0.5 font-mono text-[9px]">⌘K</kbd> busca global
      </span>
    </div>
  );
}

function SearchDropdown(props: SearchDropdownProps & { visible: boolean }) {
  return (
    <AnimatePresence>
      {props.visible && (
        <motion.div
          initial={{ opacity: 0, y: -4, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -4, scale: 0.98 }}
          transition={{ duration: 0.15, ease: 'easeOut' }}
          className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-border bg-popover shadow-xl"
          role="listbox"
        >
          <ScrollArea className="max-h-[420px]">
            <SearchDropdownContent {...props} />
          </ScrollArea>
          <KeyboardHints />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

type SearchState = ReturnType<typeof useSearch>;

function useSmartSearchActions(
  search: SearchState,
  navigate: ReturnType<typeof useNavigate>,
  callbacks: Pick<SmartSearchInputProps, 'onSearch' | 'onSelect'>,
  inputRef: RefObject<HTMLInputElement>,
) {
  const [isFocused, setIsFocused] = useState(false);
  const { onSearch, onSelect } = callbacks;
  const { addToHistory, setQuery } = search;
  const submitSearch = useCallback(
    (query: string) => {
      addToHistory(query);
      if (onSearch) onSearch(query);
      else navigate(`/?search=${encodeURIComponent(query)}`);
      setIsFocused(false);
    },
    [addToHistory, navigate, onSearch],
  );
  const selectResult = useCallback(
    (result: SearchResult) => {
      addToHistory(result.label);
      setQuery('');
      setIsFocused(false);
      if (onSelect) onSelect(result);
      else navigateToResult(navigate, result, setQuery);
    },
    [addToHistory, navigate, onSelect, setQuery],
  );
  const handleVoiceResult = useCallback(
    (transcript: string) => {
      setQuery(transcript);
      inputRef.current?.focus();
    },
    [inputRef, setQuery],
  );
  return { isFocused, setIsFocused, submitSearch, selectResult, handleVoiceResult };
}

function isAcceptInlineKey(
  event: KeyboardEvent,
  inline: { completion: string | null },
): boolean {
  return event.key === 'Tab' && Boolean(inline.completion);
}

function useInlineCompletion(
  query: string,
  suggestions: SearchResult[],
  history: string[],
  quickSuggestions: { label: string }[],
  popularProducts: ReadonlyArray<PopularProduct>,
) {
  return useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (trimmed.length < 2) return null;
    const term = completarTermo(trimmed, history, quickSuggestions, popularProducts)[0]?.term;
    if (!term) return null;
    const start = term.toLowerCase().indexOf(trimmed);
    if (start === -1 || query.length >= term.length) return null;
    return term.slice(start + query.length);
  }, [query, history, quickSuggestions, popularProducts]);
}

function useSmartSearchKeyDown(
  search: SearchState,
  selection: { index: number; setIndex: Dispatch<SetStateAction<number>> },
  actions: ReturnType<typeof useSmartSearchActions>,
  inputRef: RefObject<HTMLInputElement>,
  inline: { completion: string | null; accept: () => void },
) {
  return useCallback(
    (event: KeyboardEvent) => {
      const maxIndex = search.suggestions.length - 1;
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        selection.setIndex((current) => (current < maxIndex ? current + 1 : 0));
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        selection.setIndex((current) => (current > 0 ? current - 1 : maxIndex));
      } else if (isAcceptInlineKey(event, inline)) {
        // Autocompletar inline: Tab aceita o termo sugerido sem sair do campo.
        event.preventDefault();
        inline.accept();
      } else if (event.key === 'Enter') {
        event.preventDefault();
        const result = search.suggestions[selection.index];
        if (result) actions.selectResult(result);
        else if (inline.completion) inline.accept();
        else if (search.query.trim()) actions.submitSearch(search.query);
      } else if (event.key === 'Escape') {
        actions.setIsFocused(false);
        inputRef.current?.blur();
      }
    },
    [actions, inline, inputRef, search.query, search.suggestions, selection],
  );
}

function useSmartSearchController(props: SmartSearchInputProps) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const search = useSearch([], props.historyScope);
  // O produto mais visto e o que casam com o termo vem do dado real de visualizacoes.
  const popularProducts = usePopularSearchItems(true).data ?? EMPTY_POPULAR_PRODUCTS;
  const matchingProducts = useMemo(
    () =>
      completarTermo(
        search.query.trim().toLowerCase(),
        [],
        [],
        popularProducts,
      )
        .map((suggestion) => popularProducts.find((product) => product.name === suggestion.term))
        .filter((product): product is PopularProduct => Boolean(product)),
    [search.query, popularProducts],
  );
  const debouncedQuery = useDebounce(search.query, 150);
  const isSearching = useSearchingIndicator(debouncedQuery);
  const actions = useSmartSearchActions(search, navigate, props, inputRef);
  useDismissOnOutsideClick(containerRef, actions.setIsFocused);
  useEffect(() => setSelectedIndex(-1), [search.suggestions]);
  const { isListening } = useSpeechRecognition({
    onResult: actions.handleVoiceResult,
    language: 'pt-BR',
  });
  const selection = { index: selectedIndex, setIndex: setSelectedIndex };
  const inlineCompletion = useInlineCompletion(
    search.query,
    search.suggestions,
    search.history,
    search.quickSuggestions,
    popularProducts,
  );
  const acceptInline = useCallback(() => {
    if (!inlineCompletion) return;
    search.setQuery(search.query + inlineCompletion);
    inputRef.current?.focus();
  }, [inlineCompletion, search, inputRef]);
  const inline = { completion: inlineCompletion, accept: acceptInline };
  const handleKeyDown = useSmartSearchKeyDown(search, selection, actions, inputRef, inline);
  const showDropdown =
    actions.isFocused &&
    (search.suggestions.length > 0 ||
      search.quickSuggestions.length > 0 ||
      matchingProducts.length > 0 ||
      search.history.length > 0);
  return {
    search,
    inputRef,
    containerRef,
    selectedIndex,
    setSelectedIndex,
    isSearching,
    isListening,
    actions,
    handleKeyDown,
    showDropdown,
    matchingProducts,
    inlineCompletion,
  };
}

type SmartSearchController = ReturnType<typeof useSmartSearchController>;

function buildDropdownProps(controller: SmartSearchController): SearchDropdownProps {
  const { search, actions } = controller;
  return {
    ...search,
    matchingProducts: controller.matchingProducts,
    selectedIndex: controller.selectedIndex,
    isSearching: controller.isSearching,
    onSelect: actions.selectResult,
    onHover: controller.setSelectedIndex,
    onSubmit: actions.submitSearch,
    onAddHistory: search.addToHistory,
    onRemoveHistory: search.removeFromHistory,
    onClearHistory: search.clearHistory,
  };
}

function SmartSearchView({
  controller,
  props,
}: {
  controller: SmartSearchController;
  props: SmartSearchInputProps;
}) {
  const { search, actions } = controller;
  return (
    <div ref={controller.containerRef} className={cn('relative w-full', props.className)}>
      <SearchField
        inputRef={controller.inputRef}
        query={search.query}
        placeholder={props.placeholder ?? 'Buscar produtos, categorias, fornecedores...'}
        autoFocus={props.autoFocus ?? false}
        isFocused={actions.isFocused}
        isListening={controller.isListening}
        isSearching={controller.isSearching}
        showDropdown={controller.showDropdown}
        inlineCompletion={controller.inlineCompletion}
        onQueryChange={search.setQuery}
        onFocus={() => actions.setIsFocused(true)}
        onKeyDown={controller.handleKeyDown}
        onSubmit={() => {
          if (search.query.trim()) actions.submitSearch(search.query);
        }}
        onClear={() => {
          search.setQuery('');
          props.onSearch?.('');
        }}
      />
      <SearchDropdown {...buildDropdownProps(controller)} visible={controller.showDropdown} />
    </div>
  );
}

export const SmartSearchInput = forwardRef<HTMLDivElement, SmartSearchInputProps>(
  function SmartSearchInput(props, ref) {
    const controller = useSmartSearchController(props);
    useImperativeHandle(ref, () => controller.containerRef.current as HTMLDivElement, [
      controller.containerRef,
    ]);
    return <SmartSearchView controller={controller} props={props} />;
  },
);
