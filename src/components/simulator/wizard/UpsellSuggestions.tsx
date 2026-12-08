/**
 * UpsellSuggestions — liga o motor de sugestões (upsell-engine) ao wizard.
 *
 * O motor fala o dialeto do simulador antigo (`ConfiguredEngraving` /
 * `ProductTechnique`); aqui ele é traduzido a partir do estado do wizard.
 * Clicar numa sugestão leva o usuário ao passo onde ela é executada:
 * quantidade → altera direto; técnica / posição / complemento → volta às specs.
 */
import { useMemo } from 'react';
import { UpsellPlusPlus } from '@/components/pricing/simulator/upsell';
import type { UpsellSuggestion } from '@/components/pricing/simulator/upsell/upsell-engine';
import type {
  ConfiguredEngraving,
  ProductTechnique,
} from '@/components/pricing/simulator/types';
import type { UseSimulatorWizardReturn } from '@/hooks/simulator/useSimulatorWizard';

const PREFIXO_TIER = 'qty-tier-';

function tecnicaDoWizard(
  posicao: number,
  base: UseSimulatorWizardReturn['availableLocations'][number]['availableTechniques'][number],
): ProductTechnique {
  return {
    id: `${base.id}-${posicao}`,
    techniqueCode: base.techniqueCode,
    techniqueName: base.techniqueName,
    componentName: '',
    locationName: '',
    locationCode: '',
    composedCode: '',
    maxWidth: base.areaMaxWidth ?? null,
    maxHeight: base.areaMaxHeight ?? null,
    maxArea: null,
    maxColors: base.maxColors,
    isCurved: base.isCurved ?? false,
    isPrimary: base.isDefault,
  };
}

export function UpsellSuggestions({ wizard }: { wizard: UseSimulatorWizardReturn }) {
  const { selectedProduct, personalizations, quantity, availableLocations, setQuantity, setStep } = wizard;

  const gravacoes = useMemo<ConfiguredEngraving[]>(() => {
    if (!selectedProduct) return [];
    return personalizations.map((personalizacao, posicao) => {
      const local = availableLocations.find((l) => l.id === personalizacao.location.id);
      const base = local?.availableTechniques.find((t) => t.techniqueId === personalizacao.technique.id);
      return {
        id: personalizacao.id,
        technique: base
          ? { ...tecnicaDoWizard(posicao, base), locationName: personalizacao.location.locationName, locationCode: personalizacao.location.locationCode }
          : {
              ...tecnicaDoWizard(posicao, {
                id: personalizacao.technique.id,
                printAreaId: personalizacao.technique.id,
                techniqueId: personalizacao.technique.id,
                techniqueName: personalizacao.technique.name,
                techniqueCode: personalizacao.technique.code,
                maxColors: null,
                isDefault: false,
              }),
              locationName: personalizacao.location.locationName,
              locationCode: personalizacao.location.locationCode,
            },
        colors: personalizacao.specs.colors,
        sizeOption: null,
        tableCode: null,
      };
    });
  }, [selectedProduct, personalizations, availableLocations]);

  const tecnicas = useMemo<ProductTechnique[]>(() => {
    const vistos = new Set<string>();
    const lista: ProductTechnique[] = [];
    availableLocations.forEach((local, posicao) => {
      local.availableTechniques.forEach((base) => {
        if (vistos.has(base.techniqueId)) return;
        vistos.add(base.techniqueId);
        lista.push({
          ...tecnicaDoWizard(posicao, base),
          locationName: local.locationName,
          locationCode: local.locationCode,
        });
      });
    });
    return lista;
  }, [availableLocations]);

  if (!selectedProduct) return null;

  const aoClicar = (sugestao: UpsellSuggestion) => {
    if (sugestao.type === 'quantity_tier' && sugestao.id.startsWith(PREFIXO_TIER)) {
      const alvo = Number(sugestao.id.slice(PREFIXO_TIER.length));
      if (Number.isFinite(alvo) && alvo > 0) {
        setQuantity(alvo);
        return;
      }
    }
    setStep('specs');
  };

  return (
    <UpsellPlusPlus
      product={{
        id: selectedProduct.id,
        name: selectedProduct.name,
        price: selectedProduct.price,
        category_name: selectedProduct.categoryName ?? null,
      }}
      currentEngravings={gravacoes}
      availableTechniques={tecnicas}
      quantity={quantity}
      onSuggestionClick={aoClicar}
    />
  );
}
