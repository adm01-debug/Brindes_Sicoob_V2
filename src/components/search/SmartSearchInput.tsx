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
import { useSearch, type SearchResult } from '@/hooks/useSearch';
import { useExternalCategoriesQuery } from '@/hooks/useExternalCategoriesQuery';
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition';
import { cn } from '@/lib/utils';
import { GroupedSearchResults } from './SearchResultGroups';
import { SugestaoDeBusca } from './SugestaoDeBusca';
import { sugerirCorrecao } from '@/utils/search-suggestion';
import { looksLikeProductCode } from '@/hooks/useProductFuzzySearch';

interface SmartSearchInputProps {
  placeholder?: string;
  onSelect?: (result: SearchResult) => void;
  onSearch?: (query: string) => void;
  className?: string;
  autoFocus?: boolean;
  historyScope?: string;
}

type QuickSuggestion = { label: string; icon: string };

interface SearchDropdownProps {
  query: string;
  suggestions: SearchResult[];
  quickSuggestions: QuickSuggestion[];
  history: string[];
  selectedIndex: number;
  isSearching: boolean;
  onSelect: (result: SearchResult) => void;
  onHover: Dispatch<SetStateAction<number>>;
  onSubmit: (query: string) => void;
  onAddHistory: (term: string) => void;
  onRemoveHistory: (term: string) => void;
  onClearHistory: () => void;
  /** Vocabulário real do catálogo, para a sugestão "Você quis dizer…" (PLB-03). */
  vocabulario: readonly string[];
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
        role="combobox"
        autoComplete="off"
        className={cn(
          'h-11 border-muted-foreground/20 bg-background/80 pl-10 pr-20 backdrop-blur-sm transition-all duration-300 ease-out',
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

function EmptySearch({
  query,
  onSubmit,
  vocabulario,
}: {
  query: string;
  onSubmit: (query: string) => void;
  vocabulario: readonly string[];
}) {
  // PLB-03: só sugere quando o termo não é código de produto (código errado não
  // tem "grafia parecida", tem número trocado — sugerir levaria ao produto errado).
  const sugestao = useMemo(
    () => (looksLikeProductCode(query) ? null : sugerirCorrecao(query, vocabulario)),
    [query, vocabulario],
  );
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
      {sugestao ? null : (
        <p className="mt-1.5 text-xs text-muted-foreground/70">
          Tente buscar por nome, SKU ou categoria
        </p>
      )}
      {sugestao ? (
        <div className="mt-2">
          <SugestaoDeBusca sugestao={sugestao} onAplicar={onSubmit} />
        </div>
      ) : null}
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
        <PopularSuggestions suggestions={props.quickSuggestions} onSubmit={props.onSubmit} />
      </>
    );
  }
  return props.isSearching ? null : (
    <EmptySearch query={props.query} onSubmit={props.onSubmit} vocabulario={props.vocabulario} />
  );
}

function KeyboardHints() {
  return (
    <div className="flex items-center justify-between border-t border-border/50 bg-muted/30 px-3 py-1.5 text-[10px] text-muted-foreground/70">
      <div className="flex items-center gap-3">
        <span>
          <kbd className="rounded bg-muted px-1 py-0.5 font-mono text-[9px]">↑↓</kbd> navegar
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

function useSmartSearchKeyDown(
  search: SearchState,
  selection: { index: number; setIndex: Dispatch<SetStateAction<number>> },
  actions: ReturnType<typeof useSmartSearchActions>,
  inputRef: RefObject<HTMLInputElement>,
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
      } else if (event.key === 'Enter') {
        event.preventDefault();
        const result = search.suggestions[selection.index];
        if (result) actions.selectResult(result);
        else if (search.query.trim()) actions.submitSearch(search.query);
      } else if (event.key === 'Escape') {
        actions.setIsFocused(false);
        inputRef.current?.blur();
      }
    },
    [actions, inputRef, search.query, search.suggestions, selection],
  );
}

function useSmartSearchController(props: SmartSearchInputProps) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const search = useSearch([], props.historyScope);
  const vocabulario = useVocabularioDeBusca(search);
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
  const handleKeyDown = useSmartSearchKeyDown(search, selection, actions, inputRef);
  const showDropdown =
    actions.isFocused &&
    (search.suggestions.length > 0 ||
      search.quickSuggestions.length > 0 ||
      search.history.length > 0);
  return {
    search,
    vocabulario,
    inputRef,
    containerRef,
    selectedIndex,
    setSelectedIndex,
    isSearching,
    isListening,
    actions,
    handleKeyDown,
    showDropdown,
  };
}

type SmartSearchController = ReturnType<typeof useSmartSearchController>;

/**
 * PLB-03 — termos que existem de fato no catálogo: categorias e nomes de produto.
 * A sugestão só aponta para algo daqui, então nunca troca uma busca vazia por outra.
 */
function useVocabularioDeBusca(search: SearchState): readonly string[] {
  const { data: categorias } = useExternalCategoriesQuery();
  return useMemo(() => {
    const nomes = search.quickSuggestions.map((sugestao) => sugestao.label);
    const categoriasNomes = (categorias ?? []).map((categoria) => categoria.name);
    return Array.from(new Set([...categoriasNomes, ...nomes])).filter(Boolean);
  }, [categorias, search.quickSuggestions]);
}

function buildDropdownProps(controller: SmartSearchController): SearchDropdownProps {
  const { search, actions } = controller;
  return {
    ...search,
    selectedIndex: controller.selectedIndex,
    isSearching: controller.isSearching,
    onSelect: actions.selectResult,
    onHover: controller.setSelectedIndex,
    onSubmit: actions.submitSearch,
    onAddHistory: search.addToHistory,
    onRemoveHistory: search.removeFromHistory,
    onClearHistory: search.clearHistory,
    vocabulario: controller.vocabulario,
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
