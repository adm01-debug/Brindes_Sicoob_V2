/**
 * O selo "Mais vendido" da ficha do produto vinha do campo errado.
 *
 * `ProductDetailHeroSections` passava `featured: product.featured` — ou seja,
 * `is_featured`, que no cadastro significa "exibe o produto em posicoes de
 * destaque no catalogo" (`ProductFlagsSection.tsx`) — para o selo rotulado
 * "Mais vendido", com o tooltip "Um dos produtos mais vendidos do catalogo".
 * O campo que o negocio usa para mais vendido e `is_bestseller` (rotulado
 * "Mais Vendido" em `productPdfExport.ts`).
 *
 * Medido no catalogo (produtos ativos, 18/12/2026): 8109 no total, 2147 com
 * `is_featured` e so 596 com `is_bestseller` — 1701 produtos eram apresentados
 * ao cliente como mais vendidos sem estarem marcados como tal.
 */
import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/components/ui/tooltip';
import { DynamicTrustBadges } from '@/components/common/SocialProof';

vi.mock('@/lib/external-db', () => ({
  getProductImageUrl: vi.fn(() => '/placeholder.svg'),
  getProductPrice: vi.fn(() => 10),
  getProductStock: vi.fn(() => 5),
}));

vi.mock('@/utils/product-colors', () => ({
  normalizeColors: vi.fn(() => []),
}));

const { mapPromobrindToProduct, bestsellerVigente } = await import('@/utils/product-mapper');

const SEM_CONFIANCA = { isVerified: false, deliveryDays: null, avgRating: null };

function renderComTooltip(node: ReactNode) {
  return render(<TooltipProvider>{node}</TooltipProvider>);
}

function linhaDoCatalogo(extra: Record<string, unknown>) {
  return {
    id: 'prod-1',
    name: 'Caneta',
    sku: 'CAN-001',
    price: 10,
    stock: 5,
    category_id: '1',
    supplier_id: 'sup-1',
    is_active: true,
    min_quantity: 1,
    ...extra,
  } as never;
}

describe('bestsellerVigente — a marcacao so vale enquanto a curadoria mantem', () => {
  it('nao marca quando o catalogo nao marcou', () => {
    expect(bestsellerVigente(false, null)).toBe(false);
    expect(bestsellerVigente(null, null)).toBe(false);
    expect(bestsellerVigente(undefined, '2099-01-01T00:00:00Z')).toBe(false);
  });

  it('marca sem data de validade', () => {
    expect(bestsellerVigente(true, null)).toBe(true);
    expect(bestsellerVigente(true, '')).toBe(true);
  });

  it('deixa de marcar depois da validade', () => {
    expect(bestsellerVigente(true, '2020-01-01T00:00:00Z')).toBe(false);
    expect(bestsellerVigente(true, '2099-01-01T00:00:00Z')).toBe(true);
  });

  it('data invalida nao apaga a marcacao do catalogo', () => {
    expect(bestsellerVigente(true, 'nao-e-data')).toBe(true);
  });
});

describe('mapPromobrindToProduct — destaque nao vira mais vendido', () => {
  it('produto so com is_featured nao fica marcado como mais vendido', () => {
    const produto = mapPromobrindToProduct(
      linhaDoCatalogo({ is_featured: true, is_bestseller: false }),
    );
    expect(produto.featured).toBe(true);
    expect(produto.bestseller).toBe(false);
  });

  it('produto com is_bestseller vigente fica marcado', () => {
    const produto = mapPromobrindToProduct(
      linhaDoCatalogo({
        is_featured: false,
        is_bestseller: true,
        is_bestseller_expires_at: '2099-01-01T00:00:00Z',
      }),
    );
    expect(produto.bestseller).toBe(true);
  });

  it('produto com is_bestseller vencido deixa de ficar marcado', () => {
    const produto = mapPromobrindToProduct(
      linhaDoCatalogo({
        is_featured: true,
        is_bestseller: true,
        is_bestseller_expires_at: '2020-01-01T00:00:00Z',
      }),
    );
    expect(produto.bestseller).toBe(false);
  });
});

describe('DynamicTrustBadges — o selo so aparece com a marcacao certa', () => {
  it('nao promete "Mais vendido" a partir de destaque no catalogo', () => {
    renderComTooltip(
      <DynamicTrustBadges
        trust={SEM_CONFIANCA}
        productFlags={{ featured: true } as never}
      />,
    );
    expect(screen.queryByText('Mais vendido')).toBeNull();
  });

  it('mostra "Mais vendido" quando o catalogo marca mais vendido', () => {
    renderComTooltip(
      <DynamicTrustBadges trust={SEM_CONFIANCA} productFlags={{ bestseller: true }} />,
    );
    expect(screen.getByText('Mais vendido')).toBeTruthy();
  });

  it('o produto mapeado alimenta o selo pelo campo certo, ponta a ponta', () => {
    const soDestaque = mapPromobrindToProduct(
      linhaDoCatalogo({ is_featured: true, is_bestseller: false }),
    );
    renderComTooltip(
      <DynamicTrustBadges trust={SEM_CONFIANCA} productFlags={{ bestseller: soDestaque.bestseller }} />,
    );
    expect(screen.queryByText('Mais vendido')).toBeNull();
  });
});
