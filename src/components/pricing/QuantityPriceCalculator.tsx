/**
 * QuantityPriceCalculator — Main orchestrator.
 * Sub-components extracted to calculator/ folder.
 */
import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCustomizationPricing } from '@/hooks/useTecnicasUnificadas';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Calculator, Package, Paintbrush, Palette, Plus, X, FileText, Trophy } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PrecoIndisponivelAlert } from './PrecoIndisponivelAlert';
import { ProductSearch as UnifiedProductSearch } from './simulator/ProductSearch';
import { TechniqueMultiSelector } from './calculator/TechniqueMultiSelector';
import { TechniqueConfigCard } from './calculator/TechniqueConfigCard';
import { QuantityComparisonTable } from './calculator/QuantityComparisonTable';
import { type CalcProduct, type ProductTechnique, type SelectedTechniqueConfig, formatNumber } from './calculator/types';
import type { Product as SearchProduct } from './simulator/types';

function podeSimularPreco(produto: CalcProduct | null): produto is CalcProduct {
  return produto !== null && produto.priceAvailable !== false;
}

// FE-120: o produto vem do ProductSearch deste componente, com o price/priceAvailable
// reais do catálogo. As props productBasePrice/onSelectTechnique foram removidas porque
// nenhum consumidor as fornecia e o chamador passava 0/() => {}, o que descartava o preço.
interface QuantityPriceCalculatorProps {
  className?: string;
}

export function QuantityPriceCalculator({ className }: QuantityPriceCalculatorProps) {
  const navigate = useNavigate();
  const { isLoading: pricingLoading, calculatePrice } = useCustomizationPricing();

  const [selectedProduct, setSelectedProduct] = useState<CalcProduct | null>(null);
  const [selectedConfigs, setSelectedConfigs] = useState<SelectedTechniqueConfig[]>([]);
  const [customQuantities, setCustomQuantities] = useState<number[]>([250, 500, 1000, 2500, 5000]);
  const [newQuantity, setNewQuantity] = useState('');

  const handleProductSelect = useCallback((product: SearchProduct | null) => {
    if (!product) { setSelectedProduct(null); setSelectedConfigs([]); return; }
    setSelectedProduct({ id: product.id, name: product.name, sku: product.sku, price: product.price, priceAvailable: product.priceAvailable !== false, images: product.images, category_name: null });
    setSelectedConfigs([]);
  }, []);

  const handleToggleTechnique = useCallback((technique: ProductTechnique, add: boolean) => {
    if (add) setSelectedConfigs(prev => [...prev, { technique, colors: 1, sizeOption: 'standard', sizeModifier: 1 }]);
    else setSelectedConfigs(prev => prev.filter(c => c.technique.id !== technique.id));
  }, []);

  const handleUpdateConfig = useCallback((index: number, updated: SelectedTechniqueConfig) => {
    setSelectedConfigs(prev => { const n = [...prev]; n[index] = updated; return n; });
  }, []);

  const handleRemoveConfig = useCallback((index: number) => {
    setSelectedConfigs(prev => prev.filter((_, i) => i !== index));
  }, []);

  const handleAddQuantity = useCallback(() => {
    const qty = parseInt(newQuantity);
    if (qty > 0 && !customQuantities.includes(qty)) { setCustomQuantities(prev => [...prev, qty].sort((a, b) => a - b)); setNewQuantity(''); }
  }, [newQuantity, customQuantities]);

  const handleRemoveQuantity = useCallback((qty: number) => {
    if (customQuantities.length > 1) setCustomQuantities(prev => prev.filter(q => q !== qty));
  }, [customQuantities.length]);

  const handleCreateQuote = useCallback(() => {
    if (!selectedProduct) return;
    // FE-087: envia no contrato consumido por useQuoteInitialization
    // (`simulationData`), senão o cálculo se perdia na lista de orçamentos.
    // A tela compara várias quantidades; o orçamento abre com a menor (base
    // de negociação) e o usuário ajusta a quantidade no builder.
    const quoteQuantity = customQuantities.length > 0 ? Math.min(...customQuantities) : 1;
    navigate('/orcamentos/novo', {
      state: {
        fromSimulator: true,
        simulationData: {
          product: {
            id: selectedProduct.id,
            name: selectedProduct.name,
            sku: selectedProduct.sku,
            imageUrl: selectedProduct.images?.[0],
            price: selectedProduct.price,
          },
          quantity: quoteQuantity,
          // PR #112: a localização, o código composto e o preço da gravação
          // eram descartados aqui, então o orçamento nascia sem nota
          // "Local/Código" e sem setup/manuseio. Monta o mesmo contrato que
          // `mapSimulatorPersonalization` consome do wizard.
          personalizations: selectedConfigs.map((config) => {
            const calculation = calculatePrice?.(config.technique.techniqueCode, quoteQuantity);
            return {
              technique: { id: config.technique.id, name: config.technique.techniqueName },
              specs: {
                colors: config.colors,
                locationName: config.technique.locationName,
                locationCode: config.technique.locationCode,
                composedCode: config.technique.composedCode,
                techniqueCode: config.technique.techniqueCode,
              },
              ...(calculation
                ? {
                    pricing: {
                      setupPrice: calculation.setupPrice,
                      handlingPrice: calculation.handlingPrice ?? 0,
                      unitPrice: calculation.unitPrice,
                      totalPrice: calculation.grandTotal,
                    },
                  }
                : {}),
            };
          }),
        },
      },
    });
  }, [navigate, selectedProduct, selectedConfigs, customQuantities, calculatePrice]);

  if (pricingLoading) return (
    <Card className={className}><CardHeader><Skeleton className="h-6 w-48" /><Skeleton className="h-4 w-64 mt-2" /></CardHeader><CardContent className="space-y-4"><Skeleton className="h-16 w-full" /><Skeleton className="h-64 w-full" /></CardContent></Card>
  );

  return (
    <div className={cn("space-y-6", className)}>
      {/* Step 1: Product */}
      <Card className="animate-fade-in">
        <CardHeader><div className="flex items-center gap-2"><Package className="w-5 h-5 text-primary" /><CardTitle className="text-lg font-display">1. Selecione o Produto</CardTitle></div><CardDescription>Escolha o produto base para simular preços de gravação em diferentes tiragens</CardDescription></CardHeader>
        <CardContent><UnifiedProductSearch onSelect={handleProductSelect} selectedProduct={selectedProduct} /></CardContent>
      </Card>

      {selectedProduct?.priceAvailable === false && <PrecoIndisponivelAlert nome={selectedProduct.name} />}

      {/* Step 2: Techniques */}
      {podeSimularPreco(selectedProduct) && (
        <Card className="animate-fade-in">
          <CardHeader><div className="flex items-center gap-2"><Paintbrush className="w-5 h-5 text-primary" /><CardTitle className="text-lg font-display">2. Selecione as Técnicas de Gravação</CardTitle></div><CardDescription>Escolha uma ou mais técnicas para comparar preços</CardDescription></CardHeader>
          <CardContent><TechniqueMultiSelector productId={selectedProduct.id} selectedTechniques={selectedConfigs} onToggleTechnique={handleToggleTechnique} /></CardContent>
        </Card>
      )}

      {/* Step 3: Configure */}
      {podeSimularPreco(selectedProduct) && selectedConfigs.length > 0 && (
        <Card className="animate-fade-in">
          <CardHeader><div className="flex items-center gap-2"><Palette className="w-5 h-5 text-primary" /><CardTitle className="text-lg font-display">3. Configure as Opções</CardTitle></div><CardDescription>Defina cores e tamanho para cada técnica selecionada</CardDescription></CardHeader>
          <CardContent><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{selectedConfigs.map((config, index) => <TechniqueConfigCard key={config.technique.id} config={config} onUpdate={(u) => handleUpdateConfig(index, u)} onRemove={() => handleRemoveConfig(index)} />)}</div></CardContent>
        </Card>
      )}

      {/* Step 4: Compare */}
      {podeSimularPreco(selectedProduct) && selectedConfigs.length > 0 && (
        <Card className="animate-fade-in">
          <CardHeader><div className="flex items-center gap-2"><Calculator className="w-5 h-5 text-primary" /><CardTitle className="text-lg font-display">4. Compare Preços por Tiragem</CardTitle></div><CardDescription>Veja como o preço por unidade muda conforme a quantidade. <Trophy className="inline w-3 h-3 text-success" /> = melhor preço.</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3">
              <label className="text-sm font-medium">Tiragens para comparar:</label>
              <div className="flex flex-wrap gap-2">
                {customQuantities.map(qty => (
                  <Badge key={qty} variant="secondary" className="pl-3 pr-1 py-1 flex items-center gap-1">
                    {formatNumber(qty)}
                    <Button variant="ghost" size="icon" aria-label="Fechar" className="h-5 w-5 hover:bg-destructive/20" onClick={() => handleRemoveQuantity(qty)} disabled={customQuantities.length <= 1}><X className="w-3 h-3" /></Button>
                  </Badge>
                ))}
                <div className="flex items-center gap-1">
                  <Input type="number" placeholder="Nova qtd" value={newQuantity} onChange={(e) => setNewQuantity(e.target.value)} className="w-24 h-7 text-xs" onKeyDown={(e) => e.key === 'Enter' && handleAddQuantity()} />
                  <Button variant="outline" size="sm" className="h-7" onClick={handleAddQuantity}><Plus className="w-3 h-3" /></Button>
                </div>
              </div>
            </div>
            <QuantityComparisonTable product={selectedProduct} selectedConfigs={selectedConfigs} quantities={customQuantities} />
            <Button size="lg" className="w-full gap-2 font-display font-semibold" onClick={handleCreateQuote}><FileText className="w-5 h-5" />Criar Orçamento a partir desta Simulação</Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default QuantityPriceCalculator;
