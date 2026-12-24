// PLB-12: a ficha do produto nem sempre basta para o cooperado decidir.
// Quando dimensao, material, capacidade ou peso faltam, a compra vira chute.
// Aqui fica a unica definicao de "ficha suficiente" e o texto que a tela usa
// para pedir a analise tecnica, sem depender do formato do catalogo externo.

import type { Product } from '@/types/product-catalog';

export type PecasFicha =
  | 'dimensoes'
  | 'material'
  | 'capacidade'
  | 'peso'
  | 'personalizacao'
  | 'embalagem';

export interface AvaliacaoFicha {
  /** Peças da ficha que o produto não tem. */
  faltantes: PecasFicha[];
  /** Tem ficha completa: não precisa pedir análise. */
  completa: boolean;
  /** Só falta detalhe complementar (não impede comprar). */
  apenasComplementar: boolean;
}

const ROTULOS: Record<PecasFicha, string> = {
  dimensoes: 'dimensões',
  material: 'material',
  capacidade: 'capacidade',
  peso: 'peso',
  personalizacao: 'personalização',
  embalagem: 'embalagem',
};

/** Peças que, faltando, tornam a compra um chute. */
const ESSENCIAIS: PecasFicha[] = ['dimensoes', 'material'];

function dimensaoAusente(product: Product): boolean {
  const d = product.dimensions;
  if (!d) return true;
  const medida = [d.height_cm, d.width_cm, d.length_cm, d.diameter_cm].some(
    valor => typeof valor === 'number' && valor > 0,
  );
  return !medida;
}

function capacidadeAusente(product: Product): boolean {
  const capacidade = product.dimensions?.capacity_ml;
  return capacidade === null || capacidade === undefined;
}

function pesoAusente(product: Product): boolean {
  const capacidade = product.dimensions?.capacity_ml ?? 0;
  return capacidade > 0 && !product.dimensions?.weight_g;
}

/**
 * Avalia a ficha do produto. `capacidade` e obrigatoria quando o catalogo nao
 * declara o volume (null); peso so e cobrado depois que o volume existe, porque
 * volume zero significa "nao e recipiente" e nao "dado faltando".
 */
export function avaliarFichaDoProduto(product: Product): AvaliacaoFicha {
  const faltantes: PecasFicha[] = [];
  if (dimensaoAusente(product)) faltantes.push('dimensoes');
  if (!product.materials || product.materials.length === 0) faltantes.push('material');
  if (product.allowsPersonalization === null || product.allowsPersonalization === undefined) {
    faltantes.push('personalizacao');
  }
  if (capacidadeAusente(product)) faltantes.push('capacidade');
  if (pesoAusente(product)) faltantes.push('peso');
  if (!product.packingType) faltantes.push('embalagem');

  return {
    faltantes,
    completa: faltantes.length === 0,
    apenasComplementar: faltantes.every(
      peca => !ESSENCIAIS.includes(peca) && peca !== 'capacidade',
    ),
  };
}

export function rotularPecas(pecas: PecasFicha[]): string {
  if (pecas.length === 0) return 'ficha completa';
  const nomes = pecas.map(peca => ROTULOS[peca]);
  const primeiro = nomes[0];
  if (nomes.length === 1) return primeiro as string;
  return `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`;
}
