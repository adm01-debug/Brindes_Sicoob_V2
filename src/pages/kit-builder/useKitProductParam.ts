import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { logger } from '@/lib/logger';
import { invokeExternalDb } from '@/lib/external-db';
import { transformToKitItem } from '@/hooks/useKitBuilderTransformers';
import type { CompatibilityResult, ExternalProductForKit, KitItem } from '@/lib/kit-builder';

const SELECT_DO_PRODUTO =
  'id, name, sku, sale_price, primary_image_url, weight_g, width_mm, height_mm, length_mm, width_cm, height_cm, length_cm, materials, is_kit, category_id';

interface UseKitProductParamArgs {
  productIdParam: string | null;
  kitIdParam: string | null;
  templateIdParam: string | null;
  addItem: (item: KitItem) => CompatibilityResult;
  setKitName: (name: string) => void;
}

/**
 * Abre o montador já com o produto de `?product=`.
 *
 * A trava é o id já confirmado no kit (`appliedProductIdRef`), não um
 * booleano: `addItem` e `setKitName` vêm do `useKitBuilder` e mudam de
 * identidade a cada item/box do kit. Com um booleano, a primeira tentativa
 * travava a trava para sempre — abrir `?product=` antes de escolher a caixa
 * (addItem devolve `fits: false`) perdia o produto, e um `?product=` diferente
 * na mesma tela montada nunca era aplicado. Enquanto não entra (`fits` falso),
 * a troca da caixa reaplica; depois de entrar, mudança de itens não repete a
 * inclusão.
 */
export function useKitProductParam({
  productIdParam,
  kitIdParam,
  templateIdParam,
  addItem,
  setKitName,
}: UseKitProductParamArgs): void {
  const appliedProductIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!productIdParam || kitIdParam || templateIdParam) return;
    if (appliedProductIdRef.current === productIdParam) return;
    (async () => {
      try {
        const result = await invokeExternalDb<ExternalProductForKit>({
          table: 'products',
          operation: 'select',
          filters: { id: productIdParam },
          select: SELECT_DO_PRODUTO,
          limit: 1,
        });
        const product = result.records?.[0];
        if (product) {
          const compatibility = addItem(transformToKitItem(product));
          if (compatibility?.fits === false) return;
          appliedProductIdRef.current = productIdParam;
          setKitName(product.name || '');
          toast.success(`"${product.name}" adicionado ao kit!`, {
            description: 'Selecione uma caixa e continue montando.',
          });
        } else {
          appliedProductIdRef.current = productIdParam;
          toast.error('Produto não encontrado no catálogo');
        }
      } catch (err) {
        appliedProductIdRef.current = productIdParam;
        logger.warn('[kit-builder] Failed to load product:', err);
        toast.error('Erro ao carregar produto');
      }
    })();
  }, [productIdParam, kitIdParam, templateIdParam, addItem, setKitName]);
}
