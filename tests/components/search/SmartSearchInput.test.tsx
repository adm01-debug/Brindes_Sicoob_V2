import { createRef } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SmartSearchInput } from "@/components/search/SmartSearchInput";
import { TooltipProvider } from "@/components/ui/tooltip";

// O input consulta os produtos mais vistos; sem provedor o hook de dados quebra.
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

const setQuery = vi.fn();
const addToHistory = vi.fn();
const removeFromHistory = vi.fn();
const clearHistory = vi.fn();

vi.mock("@/hooks/useSearch", () => ({
  useSearch: () => ({
    query: "",
    setQuery,
    suggestions: [],
    quickSuggestions: [],
    history: [],
    addToHistory,
    removeFromHistory,
    clearHistory,
    isLoaded: true,
  }),
}));

vi.mock("@/hooks/useDebounce", () => ({ useDebounce: (value: string) => value }));

// O componente consulta o vocabulário do catálogo via React Query (PLB-03); o
// teste monta o input isolado, sem QueryClient, então o hook é substituído.
vi.mock("@/hooks/useExternalCategoriesQuery", () => ({
  useExternalCategoriesQuery: () => ({ data: [], isLoading: false }),
}));

describe("SmartSearchInput", () => {
  afterEach(() => {
    Reflect.deleteProperty(window, "webkitSpeechRecognition");
    vi.clearAllMocks();
  });

  it("mantém o callback de voz estável e encaminha a ref do contêiner", async () => {
    const instances: MockSpeechRecognition[] = [];

    class MockSpeechRecognition {
      continuous = false;
      interimResults = false;
      lang = "";
      onstart: (() => void) | null = null;
      onresult: ((event: SpeechRecognitionEvent) => void) | null = null;
      onerror: ((event: SpeechRecognitionErrorEvent) => void) | null = null;
      onend: (() => void) | null = null;

      constructor() {
        instances.push(this);
      }

      abort() {}
      start() {}
      stop() {}
    }

    Object.defineProperty(window, "webkitSpeechRecognition", {
      configurable: true,
      value: MockSpeechRecognition,
    });

    const ref = createRef<HTMLDivElement>();
    render(
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <TooltipProvider>
            <SmartSearchInput ref={ref} />
          </TooltipProvider>
        </QueryClientProvider>
      </MemoryRouter>,
    );

    await waitFor(() => expect(instances).toHaveLength(1));
    expect(ref.current).toBeInstanceOf(HTMLDivElement);

  });
});
