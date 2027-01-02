/**
 * E408 — paleta de cores aprovada por sistema de cooperativa.
 *
 * Decisão do dono (04/12/2026): Sicoob, Sicredi e Unimed = neutras + verde;
 * Cresol = neutras + laranja. Neutras: transparente, prata, natural e dourado.
 * Em cor dupla, as duas precisam estar na paleta.
 *
 * Quem classifica a cor é o cadastro do Gifts (`product_variants.color_id` →
 * `color_variations` → `color_groups`). Cor sem cadastro nunca é aprovada.
 */
export type SistemaCooperativa = 'sicoob' | 'sicredi' | 'unimed' | 'cresol';

const COR_PRINCIPAL: Record<SistemaCooperativa, string> = {
  sicoob: 'verde',
  sicredi: 'verde',
  unimed: 'verde',
  cresol: 'laranja',
};

const GRUPOS_NEUTROS = ['transparente', 'prata', 'natural', 'dourado'];
/** No cadastro do Gifts, a variação "Natural" fica dentro do grupo Bege. */
const VARIACOES_NEUTRAS = ['natural'];

const COR_DUPLA = /[/+&,]|\s-\s|\s(e|com)\s/i;
const PALAVRAS_DE_COR = /\b(preto|branco|cinza|azul|vermelho|vinho|amarelo|laranja|verde|rosa|roxo|marrom|cobre|bronze|colorido|estampado|xadrez)\b/gi;

export interface CorClassificada {
  groupSlug?: string | null;
  variationSlug?: string | null;
}

export function corNaPaleta(
  nome: string | null | undefined,
  cadastro: CorClassificada,
  sistema: SistemaCooperativa = 'sicoob',
): boolean {
  const principal = COR_PRINCIPAL[sistema];
  const grupo = cadastro.groupSlug ?? '';
  const aprovada =
    grupo === principal ||
    GRUPOS_NEUTROS.includes(grupo) ||
    VARIACOES_NEUTRAS.includes(cadastro.variationSlug ?? '');
  if (!aprovada) return false;
  if (!nome || !COR_DUPLA.test(nome)) return true;
  return (nome.match(PALAVRAS_DE_COR) ?? []).every((cor) => cor.toLowerCase() === principal);
}

export function mesmaCor(a: string | null | undefined, b: string | null | undefined): boolean {
  return (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase();
}

/** Lista de cores de um produto: só as aprovadas, sem repetir nome. */
export function filtrarCoresDaPaleta<T>(
  cores: readonly T[] | null | undefined,
  sistema: SistemaCooperativa = 'sicoob',
): T[] {
  const vistas = new Set<string>();
  return (cores ?? []).filter((cor) => {
    if (typeof cor !== 'object' || cor === null) return false;
    const { name, ...cadastro } = cor as CorClassificada & { name?: string | null };
    const chave = (name ?? '').trim().toLowerCase();
    if (!corNaPaleta(name, cadastro, sistema) || vistas.has(chave)) return false;
    vistas.add(chave);
    return true;
  });
}
