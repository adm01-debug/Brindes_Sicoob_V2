/**
 * AdvancedSearchPage - busca avancada com sugestoes, historico, voz e busca por foto.
 *
 * O componente `AdvancedSearch` existia desde antes mas nenhuma rota o montava:
 * com isso a busca por voz, o historico de buscas e os filtros rapidos ficavam
 * inacessiveis. Esta pagina da porta de entrada para ele (FE-043).
 */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AdvancedSearch } from '@/components/search/AdvancedSearch';
import {
  VisualSearchResultsDialog,
  type VisualSearchOutcome,
} from '@/components/search/VisualSearchResultsDialog';
import type { ProductAnalysis, SearchResult } from '@/components/search/VisualSearchButton';

export default function AdvancedSearchPage() {
  const navigate = useNavigate();
  const [visualOutcome, setVisualOutcome] = useState<VisualSearchOutcome | null>(null);

  const handleSearch = (term: string) => {
    if (!term.trim()) return;
    navigate(`/filtros?busca=${encodeURIComponent(term)}`);
  };

  const handleVisualResults = (products: unknown[], analysis: ProductAnalysis) => {
    setVisualOutcome({ products: products as SearchResult[], analysis });
  };

  return (
    <div className="container mx-auto max-w-4xl px-4 py-8">
      <header>
        <h1 className="text-2xl font-semibold text-foreground">Busca avançada</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Encontre produtos por texto, por voz ou enviando uma foto do item.
        </p>
      </header>

      <div className="mt-6">
        <AdvancedSearch onSearch={handleSearch} onVisualSearchResults={handleVisualResults} />
      </div>

      <div className="mt-8 rounded-lg border border-border/60 bg-secondary/30 p-4 text-sm text-muted-foreground">
        <p className="flex items-center gap-2 font-medium text-foreground">
          <Search className="h-4 w-4" aria-hidden="true" />
          Atalhos dispon?veis
        </p>
        <ul className="mt-2 list-disc pl-5 space-y-1">
          <li><kbd className="rounded border px-1">Ctrl</kbd> + <kbd className="rounded border px-1">K</kbd> abre a busca rápida em qualquer tela.</li>
          <li>O microfone busca por voz (quando o navegador suporta).</li>
          <li>O ícone de câmera compara uma foto sua com o cat?logo.</li>
        </ul>
      </div>

      <Button variant="ghost" className="mt-6" onClick={() => navigate(-1)}>
        <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
        Voltar
      </Button>

      <VisualSearchResultsDialog outcome={visualOutcome} onClose={() => setVisualOutcome(null)} />
    </div>
  );
}
