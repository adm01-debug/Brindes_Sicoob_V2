/**
 * SIC-090 — conferencia fisica do kit no servidor.
 *
 * O kit builder calcula ocupacao no navegador, mas o orcamento nao carregava
 * essa conta: caixa escolhida e cotada antes de conferir se os itens cabem.
 * Aqui a conferencia roda antes da criacao, com o dado fisico lido do catalogo
 * (nao do que o navegador afirmou), e depois e gravada no orcamento.
 *
 * Fonte dos numeros no catalogo `products`:
 *  - dimensoes internas da caixa: `internal_*_cm` (senao `*_cm` externas);
 *  - volume do item: `internal_*_cm` > `box_*_cm` > `*_cm`; no fim
 *    `box_volume_cm3`, que o cadastro ja mantem pronto;
 *  - peso do item: `weight_g`.
 */
import type { CatalogProduct } from './catalog.ts';

/** Mesmo fator de `src/lib/kit-builder/volume-calculator.ts` e do SQL. */
export const EFICIENCIA_EMPACOTAMENTO = 0.75;

/** O que a tela do montador mostra hoje; repetido aqui para o erro falar a mesma lingua. */
export const MENSAGEM_NAO_CABE =
  'Os itens não cabem na caixa escolhida. Troque para uma caixa maior ou reduza a quantidade.';

export interface DimensoesCaixa {
  largura_cm: number | null;
  altura_cm: number | null;
  profundidade_cm: number | null;
  largura_interna_cm: number | null;
  altura_interna_cm: number | null;
  profundidade_interna_cm: number | null;
}

export interface ItemFisico {
  volume_cm3: number | null;
  weight_g: number | null;
}

type Raw = Record<string, unknown>;

const positive = (value: unknown): number | null => {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
};

export function lerDimensoesCaixa(produto: CatalogProduct | Raw | undefined): DimensoesCaixa {
  const raw = (produto ?? {}) as Raw;
  return {
    largura_cm: positive(raw.width_cm),
    altura_cm: positive(raw.height_cm),
    profundidade_cm: positive(raw.length_cm),
    largura_interna_cm: positive(raw.internal_width_cm),
    altura_interna_cm: positive(raw.internal_height_cm),
    profundidade_interna_cm: positive(raw.internal_length_cm),
  };
}

export function lerItemFisico(produto: CatalogProduct | Raw | undefined): ItemFisico {
  const raw = (produto ?? {}) as Raw;
  const interno = [positive(raw.internal_width_cm), positive(raw.internal_height_cm), positive(raw.internal_length_cm)];
  const caixa = [positive(raw.box_width_cm), positive(raw.box_height_cm), positive(raw.box_length_cm)];
  const externo = [positive(raw.width_cm), positive(raw.height_cm), positive(raw.length_cm)];
  const volumeBruto =
    interno.every((n) => n !== null)
      ? interno[0]! * interno[1]! * interno[2]!
      : caixa.every((n) => n !== null)
        ? caixa[0]! * caixa[1]! * caixa[2]!
        : externo.every((n) => n !== null)
          ? externo[0]! * externo[1]! * externo[2]!
          : positive(raw.box_volume_cm3);
  return { volume_cm3: volumeBruto, weight_g: positive(raw.weight_g) };
}

function volumeUtilCaixa(caixa: DimensoesCaixa): number | null {
  const interna = [caixa.largura_interna_cm, caixa.altura_interna_cm, caixa.profundidade_interna_cm];
  const externa = [caixa.largura_cm, caixa.altura_cm, caixa.profundidade_cm];
  const dimensoes = interna.every((n) => n !== null) ? interna : externa;
  if (!dimensoes.every((n) => n !== null)) return null;
  return dimensoes[0]! * dimensoes[1]! * dimensoes[2]! * EFICIENCIA_EMPACOTAMENTO;
}

export interface ConferenciaFisica {
  volume_caixa_cm3: number | null;
  ocupacao_percent: number | null;
  peso_total_g: number;
  cabe: boolean;
  /** Falso quando o catalogo nao tem o dado e a conta nao pode ser feita. */
  calculavel: boolean;
}

/**
 * Confere a composicao. Devolve `calculavel: false` em vez de aprovar no
 * escuro: sem dimensao, a decisao e humana e o orcamento sai marcado.
 */
export function conferirComposicao(
  caixa: DimensoesCaixa,
  itens: { quantidade: number; fisico: ItemFisico }[],
): ConferenciaFisica {
  const util = volumeUtilCaixa(caixa);
  const volumeItens = itens.reduce((total, item) => total + (item.fisico.volume_cm3 ?? 0) * item.quantidade, 0);
  const peso = itens.reduce((total, item) => total + (item.fisico.weight_g ?? 0) * item.quantidade, 0);
  const semDimensao = itens.some((item) => item.fisico.volume_cm3 === null);

  if (util === null || semDimensao || itens.length === 0) {
    return {
      volume_caixa_cm3: null,
      ocupacao_percent: null,
      peso_total_g: Math.round(peso),
      cabe: true,
      calculavel: false,
    };
  }

  const ocupacao = Math.round((volumeItens / util) * 1000) / 10;
  return {
    volume_caixa_cm3: Math.round((util / EFICIENCIA_EMPACOTAMENTO) * 100) / 100,
    ocupacao_percent: ocupacao,
    peso_total_g: Math.round(peso),
    cabe: ocupacao <= 100,
    calculavel: true,
  };
}

/** Corpo que o SQL espera em `sicoob_conferir_caixa_do_kit`. */
export function payloadConferencia(
  caixa: DimensoesCaixa,
  itens: { quantidade: number; fisico: ItemFisico }[],
): { box: Record<string, unknown>; items: Record<string, unknown>[] } {
  return {
    box: {
      width_cm: caixa.largura_cm,
      height_cm: caixa.altura_cm,
      depth_cm: caixa.profundidade_cm,
      internal_width_cm: caixa.largura_interna_cm,
      internal_height_cm: caixa.altura_interna_cm,
      internal_depth_cm: caixa.profundidade_interna_cm,
      max_weight_g: null,
    },
    items: itens.map((item) => ({
      volume_cm3: item.fisico.volume_cm3,
      weight_g: item.fisico.weight_g,
      quantity: item.quantidade,
    })),
  };
}
