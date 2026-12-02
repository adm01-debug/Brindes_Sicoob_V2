import type React from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SORT_OPTIONS } from "@/hooks/useAdvancedFilters";
import { InlineColorGroupFilter } from "./InlineColorGroupFilter";
import { ExternalCategoryFilter } from "./ExternalCategoryFilter";
import { DebouncedPriceInput } from "./DebouncedPriceInput";
import { CommemorativeDateFilter } from "./CommemorativeDateFilter";
import type { ColorFilterSelection } from "./ColorGroupFilter";

// Re-export types for backward compatibility
const ACTIVE_ORANGE_BORDER = 'border-orange/60';

function hasOptions(options: unknown[], selected: unknown[], loading: boolean, error: Error | null) {
  return options.length > 0 || selected.length > 0 || loading || Boolean(error);
}

export type { FilterState, FilterPanelProps } from "./filter-panel/types";
export { defaultFilters, SECTION_CONFIG, SECTION_GROUPS } from "./filter-panel/types";

import { type FilterPanelProps, SECTION_CONFIG, SECTION_GROUPS } from "./filter-panel/types";
import { useFilterPanelState } from "./filter-panel/useFilterPanelState";
import { FilterSection, GroupSeparator } from "./filter-panel/FilterSection";
import { FilterPanelHeader } from "./filter-panel/FilterPanelHeader";
import { SuppliersFilter } from "./filter-panel/sections/SuppliersFilter";
import { MaterialsFilter } from "./filter-panel/sections/MaterialsFilter";
import { RamosFilter } from "./filter-panel/sections/RamosFilter";
import {
  PublicoFilter,
  EndomarketingFilter,
  TechniquesFilter,
  TagsFilter,
  QuickOptionsFilter,
} from "./filter-panel/sections/SimpleFilters";
import { SizeFilter } from "./filter-panel/sections/SizeFilter";

function sectionHasAvailableOptions(
  sectionId: string,
  state: ReturnType<typeof useFilterPanelState>,
  filters: FilterPanelProps['filters'],
): boolean {
  const availability: Record<string, boolean> = {
    tecnicas: state.techniqueOptions.length > 0,
    tags: state.tagOptions.length > 0,
    publico: hasOptions(state.publicoAlvoOptions, filters.publicoAlvo, state.publicoAlvoOptionsLoading, state.publicoAlvoOptionsError),
    endomarketing: hasOptions(state.endomarketingOptions, filters.endomarketing, state.endomarketingOptionsLoading, state.endomarketingOptionsError),
    temas: hasOptions(state.temaSicoobOptions, filters.sicoobThemes, state.temaSicoobOptionsLoading, state.temaSicoobOptionsError),
  };
  return availability[sectionId] ?? true;
}

function MarketingOptionsState({ loading, error, onRetry, children }: {
  loading: boolean;
  error: Error | null;
  onRetry: () => void;
  children: React.ReactNode;
}) {
  if (loading) return <p role="status" className="px-1 text-xs text-muted-foreground">Carregando opções...</p>;
  return <>
    {error && <div role="alert" className="mx-1 mb-2 rounded-md border border-destructive/30 bg-destructive/5 p-2 text-xs">
      <p>Não foi possível carregar estas opções.</p>
      <button type="button" className="mt-1 font-medium text-primary underline underline-offset-2" onClick={onRetry}>Tentar novamente</button>
    </div>}
    {children}
  </>;
}

export function FilterPanel({ filters, onFilterChange, onReset, activeFiltersCount, products = [] }: FilterPanelProps) {
  const state = useFilterPanelState(filters, onFilterChange, products);

  const renderSection = (id: string, renderContent?: () => React.ReactNode) => {
    const config = SECTION_CONFIG[id];
    if (!config || !renderContent) return null;
    if (!state.sectionMatchesSearch(id, config.title)) return null;
    return (
      <FilterSection
        key={id}
        id={id}
        title={config.title}
        icon={config.icon}
        openSections={state.openSections}
        onToggle={state.toggleSection}
        activeCount={state.sectionCounts[id]}
        activeSummary={state.sectionSummaries[id]}
      >
        {state.openSections.includes(id) && renderContent()}
      </FilterSection>
    );
  };

  const sectionRenderers: Record<string, () => React.ReactNode> = {
    cores: () => (
      <InlineColorGroupFilter
        selection={{ groups: filters.colorGroups, variations: filters.colorVariations, nuances: filters.colorNuances }}
        onChange={(selection: ColorFilterSelection) => {
          onFilterChange({ ...filters, colorGroups: selection.groups, colorVariations: selection.variations, colorNuances: selection.nuances });
        }}
        showNuances showVariations
      />
    ),
    categorias: () => (
      <ExternalCategoryFilter
        selectedCategories={filters.categories}
        onCategoriesChange={(categories) => onFilterChange({ ...filters, categories })}
        compact
      />
    ),
    estoque: () => (
      <div className="px-1">
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground text-xs whitespace-nowrap">Mínimo por cor</span>
          <DebouncedPriceInput value={filters.minStock || ''} onChange={(v) => onFilterChange({ ...filters, minStock: v })} fallback={0} placeholder="Ex: 500" min={0} className={filters.minStock > 0 ? ACTIVE_ORANGE_BORDER : ''} />
          <span className="text-muted-foreground text-xs">un.</span>
        </div>
      </div>
    ),
    preco: () => (
      <div className="px-1">
        <div className="flex items-center gap-2 text-sm">
          <div className="flex items-center gap-1 flex-1">
            <span className="text-muted-foreground text-xs">R$</span>
            <DebouncedPriceInput value={filters.priceRange[0]} onChange={(v) => onFilterChange({ ...filters, priceRange: [v, filters.priceRange[1]] })} fallback={0} min={0} className={filters.priceRange[0] > 0 ? ACTIVE_ORANGE_BORDER : ''} />
          </div>
          <span className="text-muted-foreground text-xs">até</span>
          <div className="flex items-center gap-1 flex-1">
            <span className="text-muted-foreground text-xs">R$</span>
            <DebouncedPriceInput value={filters.priceRange[1] >= 9999 ? '' : filters.priceRange[1]} onChange={(v) => onFilterChange({ ...filters, priceRange: [filters.priceRange[0], v || 9999] })} fallback={9999} placeholder="Sem limite" min={0} className={filters.priceRange[1] < 9999 ? ACTIVE_ORANGE_BORDER : ''} />
          </div>
        </div>
      </div>
    ),
    fornecedores: () => (
      <SuppliersFilter
        filters={filters}
        supplierSearch={state.supplierSearch}
        setSupplierSearch={state.setSupplierSearch}
        supplierOptions={state.supplierOptions}
        suppliersLoading={state.suppliersLoading}
        toggleArrayFilter={state.toggleArrayFilter}
      />
    ),
    publico: () => (
      <MarketingOptionsState loading={state.publicoAlvoOptionsLoading} error={state.publicoAlvoOptionsError} onRetry={state.retryPublicoAlvoOptions}>
        <PublicoFilter
          filters={filters}
          publicoAlvoOptions={state.publicoAlvoOptions}
          publicoSearch={state.publicoSearch}
          setPublicoSearch={state.setPublicoSearch}
          toggleArrayFilter={state.toggleArrayFilter}
        />
      </MarketingOptionsState>
    ),
    "datas-comemorativas": () => (
      <CommemorativeDateFilter
        selectedDates={filters.datasComemorativas}
        onToggleDate={(slug) => state.toggleArrayFilter('datasComemorativas', slug)}
        onClearDates={() => onFilterChange({ ...filters, datasComemorativas: [] })}
        compact
      />
    ),
    endomarketing: () => (
      <MarketingOptionsState loading={state.endomarketingOptionsLoading} error={state.endomarketingOptionsError} onRetry={state.retryEndomarketingOptions}>
        <EndomarketingFilter
          filters={filters}
          endomarketingOptions={state.endomarketingOptions}
          endoSearch={state.endoSearch}
          setEndoSearch={state.setEndoSearch}
          toggleArrayFilter={state.toggleArrayFilter}
        />
      </MarketingOptionsState>
    ),
    materiais: () => (
      <MaterialsFilter
        materialSearch={state.materialSearch}
        setMaterialSearch={state.setMaterialSearch}
        materialGroups={state.materialGroups}
        allMaterials={state.allMaterials}
        materialsLoading={state.materialsLoading}
        materialFilterState={state.materialFilterState}
        toggleMaterialGroup={state.toggleMaterialGroup}
        toggleMaterialType={state.toggleMaterialType}
        isMaterialGroupSelected={state.isMaterialGroupSelected}
        getTypesForGroup={state.getTypesForGroup}
        openSections={state.openSections}
        toggleSection={state.toggleSection}
      />
    ),
    "ramos-atividade": () => (
      <RamosFilter
        filters={filters}
        onFilterChange={onFilterChange}
        ramoSearch={state.ramoSearch}
        setRamoSearch={state.setRamoSearch}
        ramoGroups={state.ramoGroups}
        allSegmentos={state.allSegmentos}
        ramosLoading={state.ramosLoading}
        totalRamoGroups={state.totalRamoGroups}
        totalRamoSegmentos={state.totalRamoSegmentos}
        getSegmentosForRamo={state.getSegmentosForRamo}
        productCountsByRamo={state.productCountsByRamo}
      />
    ),
    tecnicas: () => (
      <TechniquesFilter
        filters={filters}
        techniqueOptions={state.techniqueOptions}
        techniqueSearch={state.techniqueSearch}
        setTechniqueSearch={state.setTechniqueSearch}
        toggleArrayFilter={state.toggleArrayFilter}
      />
    ),
    tags: () => (
      <TagsFilter
        filters={filters}
        tagOptions={state.tagOptions}
        tagSearch={state.tagSearch}
        setTagSearch={state.setTagSearch}
        toggleArrayFilter={state.toggleArrayFilter}
      />
    ),
    "opcoes-rapidas": () => (
      <QuickOptionsFilter filters={filters} toggleBooleanFilter={state.toggleBooleanFilter} />
    ),
    ordenacao: () => (
      <Select value={filters.sortBy || 'name'} onValueChange={(value) => onFilterChange({ ...filters, sortBy: value })}>
        <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
        <SelectContent>
          {SORT_OPTIONS.map(option => (
            <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    ),
    temas: () => (
      <MarketingOptionsState loading={state.temaSicoobOptionsLoading} error={state.temaSicoobOptionsError} onRetry={state.retryTemaSicoobOptions}>
        <div className="flex flex-wrap gap-1.5 px-1">
          {state.temaSicoobOptions.map((tema) => {
            const isSelected = (filters.sicoobThemes || []).includes(tema.slug);
            return (
              <button
                key={tema.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => state.toggleArrayFilter("sicoobThemes", tema.slug)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-all ${
                  isSelected
                    ? "bg-sicoob-green text-white border-sicoob-green shadow-sm"
                    : "bg-card border-border text-foreground hover:border-sicoob-green/40 hover:bg-accent"
                }`}
              >
                {tema.name} <span className="opacity-70">({tema.productCount})</span>
              </button>
            );
          })}
        </div>
      </MarketingOptionsState>
    ),
    "tiragem-minima": () => (
      <div className="px-1">
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground text-xs whitespace-nowrap">Máximo de</span>
          <DebouncedPriceInput 
            value={filters.minQuantity || ''} 
            onChange={(v) => onFilterChange({ ...filters, minQuantity: v })} 
            fallback={0} 
            placeholder="Ex: 100" 
            min={0} 
            className={filters.minQuantity && filters.minQuantity > 0 ? 'border-sicoob-green/60' : ''} 
          />
          <span className="text-muted-foreground text-xs">un.</span>
        </div>
      </div>
    ),
    genero: () => (
      <div className="flex flex-wrap gap-2 px-1">
        {["Masculino", "Feminino", "Unissex"].map((g) => {
          const isSelected = (filters.gender || []).includes(g);
          return (
            <button
              key={g}
              onClick={() => state.toggleArrayFilter("gender", g)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-all ${
                isSelected
                  ? "bg-sicoob-green text-white border-sicoob-green shadow-sm"
                  : "bg-card border-border text-foreground hover:border-sicoob-green/40 hover:bg-accent"
              }`}
            >
              {g}
            </button>
          );
        })}
      </div>
    ),

    tamanhos: () => (
      <SizeFilter
        selectedSizes={filters.sizes || []}
        onToggleSize={(size) => state.toggleArrayFilter("sizes", size)}
        products={products as Array<{ variations?: Array<{ size_code?: string | null }> }>}
        availableSizes={state.availableSizes}
        isLoading={state.availableSizesLoading}
        error={state.availableSizesError}
        onRetry={state.retryAvailableSizes}
      />
    ),
  };

  return (
    <div className="space-y-0">
      <FilterPanelHeader
        activeFiltersCount={activeFiltersCount}
        onReset={onReset}
        collapseAllSections={state.collapseAllSections}
        filterSearch={state.filterSearch}
        setFilterSearch={state.setFilterSearch}
      />


      <div className="space-y-0">
        {SECTION_GROUPS.map((group) => {
          const visibleSections = group.sections.filter(sId => {
            const config = SECTION_CONFIG[sId];
            if (!config) return false;
            if (!state.sectionMatchesSearch(sId, config.title)) return false;
            return sectionHasAvailableOptions(sId, state, filters);
          });
          if (visibleSections.length === 0) return null;
          return (
            <div key={group.label}>
              <GroupSeparator label={group.label} icon={group.icon} />
              <div className="space-y-0">
                {visibleSections.map(sId => renderSection(sId, sectionRenderers[sId]))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
