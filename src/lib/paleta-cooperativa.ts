/**
 * E408 — paleta de cores aprovada por sistema de cooperativa.
 *
 * Decisão do dono (04/12/2026): neutras (branco, cinza, preto, prata, dourado,
 * transparente e natural) + a cor da cooperativa: verde para Sicoob, Sicredi e
 * Unimed; laranja para Cresol. Colorido ou estampado nunca entra. Em cor dupla,
 * as duas precisam estar na paleta.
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

const GRUPOS_NEUTROS = ['branco', 'cinza', 'preto', 'prata', 'dourado', 'transparente', 'natural'];
/** No cadastro do Gifts, "Natural" e afins podem ser variação de outro grupo (Bege). */
const VARIACOES_NEUTRAS = ['natural', 'bambu', 'madeira'];

const COR_DUPLA = /[/+&,-]|\s(e|com)\s/i;
const ESTAMPADO = /\b(colorid[oa]s?|estampad[oa]s?|xadrez|sortid[oa]s?|multicor(es)?)\b/;
/** Palavras de cor que não são neutras, sem acento, com o feminino. */
const PALAVRAS_DE_COR =
  /\b(azul|vermelh[oa]|vinho|bordo|amarel[oa]|laranja|verde|rosa|pink|rox[oa]|lilas|violeta|marrom|bege|caramelo|salmao|coral|turquesa|magenta|ciano|cobre|bronze)\b/g;

const semAcento = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

export interface CorClassificada {
  groupSlug?: string;
  variationSlug?: string;
}

function grupoAprovado(cadastro: CorClassificada, principal: string): boolean {
  const grupo = cadastro.groupSlug ?? '';
  return (
    grupo === principal ||
    GRUPOS_NEUTROS.includes(grupo) ||
    VARIACOES_NEUTRAS.includes(cadastro.variationSlug ?? '')
  );
}

export function corNaPaleta(
  nome: string | null | undefined,
  cadastro: CorClassificada,
  sistema: SistemaCooperativa = 'sicoob',
): boolean {
  const principal = COR_PRINCIPAL[sistema];
  const texto = semAcento(nome ?? '');
  const descricao = `${texto} ${cadastro.groupSlug} ${cadastro.variationSlug}`;
  if (!grupoAprovado(cadastro, principal) || ESTAMPADO.test(descricao)) return false;
  if (!COR_DUPLA.test(texto)) return true;
  return (texto.match(PALAVRAS_DE_COR) ?? []).every((cor) => cor === principal);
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
