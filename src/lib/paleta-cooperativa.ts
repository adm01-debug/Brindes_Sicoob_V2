/**
 * E408 — Paleta de cores aprovada por sistema de cooperativa.
 *
 * Decisão do dono (04/12/2026): Sicoob, Sicredi e Unimed = neutras + verde;
 * Cresol = neutras + laranja. A classificação de cada cor vem do cadastro do
 * Gifts (3 níveis: grupo, variação, nuance). Esta é a ÚNICA função de filtro:
 * vitrine, orçamento e gravação do item usam exatamente a mesma regra.
 *
 * Dúvidas registradas no mural (não inventadas aqui):
 * - lista exata das neutras: usamos transparente, prata, natural e dourado
 *   (§E423 do DETALHES.md); branco/preto/cinza NÃO entram como neutras;
 * - cor sem classificação não é aprovada em silêncio (fica de fora);
 * - produto sem nenhuma cor aprovada: lista vazia, sem quebrar a tela.
 */
import { detectColorGroup } from '@/utils/product-colors';

export type SistemaCooperativa = 'sicoob' | 'sicredi' | 'unimed' | 'cresol';

export interface PaletaDaCooperativa {
  sistema: SistemaCooperativa;
  neutras: readonly string[];
  principal: string;
}

export interface CorParaFiltrar {
  name?: string | null;
  group?: string | null;
  groupSlug?: string | null;
  variationSlug?: string | null;
  hex?: string | null;
  colors?: readonly CorParaFiltrar[] | null;
}

const NEUTRAS: readonly string[] = ['transparente', 'prata', 'natural', 'dourado'];

const PALETAS: Record<SistemaCooperativa, PaletaDaCooperativa> = {
  sicoob: { sistema: 'sicoob', neutras: NEUTRAS, principal: 'verde' },
  sicredi: { sistema: 'sicredi', neutras: NEUTRAS, principal: 'verde' },
  unimed: { sistema: 'unimed', neutras: NEUTRAS, principal: 'verde' },
  cresol: { sistema: 'cresol', neutras: NEUTRAS, principal: 'laranja' },
};

export function paletaPorSistema(sistema: string | null | undefined): PaletaDaCooperativa {
  const chave = (sistema ?? '').trim().toLowerCase();
  if (chave === 'sicoob' || chave === 'sicredi' || chave === 'unimed' || chave === 'cresol') {
    return PALETAS[chave];
  }
  // Sem sistema informado, vale a paleta do Sicoob (único sistema hoje em produção).
  return PALETAS.sicoob;
}

export function normalizarTexto(valor: string | null | undefined): string {
  return (valor ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function contemTermo(texto: string, termo: string): boolean {
  return new RegExp(`(^|\\s)${termo}(\\s|$)`).test(texto);
}

/**
 * Classifica uma cor nos 3 níveis do Gifts: grupo → variação → nuance.
 * `grupo` é o nível mais amplo; `variacao` o nome; `nuance` o adjetivo/hex.
 * O nível mais específico que reconhecemos decide (nuance > variação > grupo).
 */
export function classificarCor(
  cor: CorParaFiltrar,
): { grupo: string; variacao: string; nuance: string | null; reconhecida: boolean } {
  const nome = normalizarTexto(cor.name);
  const grupoInformado = normalizarTexto(cor.group || cor.groupSlug);
  const variacaoInformada = normalizarTexto(cor.variationSlug);
  const hex = (cor.hex ?? '').trim().toLowerCase();

  // Nuance: adjetivo que qualifica a cor (dourado, prata, natural, transparente).
  for (const nuance of ['dourado', 'ouro', 'gold', 'prata', 'prateado', 'silver', 'natural', 'transparente', 'transparent']) {
    if (nome === nuance || contemTermo(nome, nuance)) {
      return { grupo: grupoInformado, variacao: variacaoInformada || nome, nuance, reconhecida: true };
    }
  }
  if (nome || grupoInformado || variacaoInformada) {
    const grupo = detectarGrupo(grupoInformado || nome);
    return { grupo, variacao: variacaoInformada || nome, nuance: null, reconhecida: Boolean(grupo) };
  }
  if (hex) {
    const grupo = detectarGrupoPorHex(hex);
    return { grupo, variacao: '', nuance: null, reconhecida: Boolean(grupo) };
  }
  return { grupo: '', variacao: '', nuance: null, reconhecida: false };
}

function detectarGrupo(texto: string): string {
  if (!texto) return '';
  if (contemTermo(texto, 'verde') || contemTermo(texto, 'green')) return 'verde';
  if (contemTermo(texto, 'laranja') || contemTermo(texto, 'orange')) return 'laranja';
  if (contemTermo(texto, 'azul') || contemTermo(texto, 'blue')) return 'azul';
  if (contemTermo(texto, 'vermelho') || contemTermo(texto, 'red')) return 'vermelho';
  if (contemTermo(texto, 'amarelo') || contemTermo(texto, 'yellow')) return 'amarelo';
  if (contemTermo(texto, 'rosa') || contemTermo(texto, 'pink')) return 'rosa';
  if (contemTermo(texto, 'roxo') || contemTermo(texto, 'purple')) return 'roxo';
  if (contemTermo(texto, 'marrom') || contemTermo(texto, 'brown')) return 'marrom';
  if (contemTermo(texto, 'preto') || contemTermo(texto, 'black')) return 'preto';
  if (contemTermo(texto, 'branco') || contemTermo(texto, 'white')) return 'branco';
  if (contemTermo(texto, 'cinza') || contemTermo(texto, 'gray') || contemTermo(texto, 'grey')) return 'cinza';
  const inferido = detectColorGroup(texto).toLowerCase();
  return inferido === 'transparente' ? 'transparente' : inferido;
}

function detectarGrupoPorHex(hex: string): string {
  const normalizado = hex.startsWith('#') ? hex.slice(1) : hex;
  if (!/^[\da-f]{3,8}$/.test(normalizado)) return '';
  const rgb = normalizado.length <= 4
    ? normalizado.slice(0, 3).split('').map((c) => parseInt(c + c, 16))
    : normalizado.slice(0, 6).match(/.{2}/g)!.map((c) => parseInt(c, 16));
  const [r, g, b] = rgb as [number, number, number];
  if (r <= 8 && g <= 8 && b <= 8) return 'nao_classificada';
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max - min < 18) return 'nao_classificada';
  if (max === g) return 'verde';
  if (r - g > 40 && r - b > 40 && g > 90) return 'laranja';
  if (max === r) return 'vermelho';
  if (max === b) return 'azul';
  return 'nao_classificada';
}

function corPermitida(cor: CorParaFiltrar, paleta: PaletaDaCooperativa): boolean {
  const classificada = classificarCor(cor);
  if (!classificada.reconhecida) return false;
  const nome = normalizarTexto(cor.name);
  // Cor com hex explicito de nuance (ex.: dourado #FFD700) é neutra.
  if (isNeutra(classificada.nuance) || isNeutra(classificada.grupo)) return true;
  if (classificada.nuance === null && nome && paleta.neutras.some((n) => contemTermo(nome, n))) return true;
  return classificada.grupo === paleta.principal;
}

function isNeutra(valor: string | null | undefined): boolean {
  if (!valor) return false;
  const normalizado = normalizarTexto(valor);
  return NEUTRAS.includes(normalizado);
}

/** A cor do produto é aprovada pela paleta? Cor sem classificação nunca é aprovada em silêncio. */
export function corDentroDaPaleta(cor: CorParaFiltrar, sistema?: string | null): boolean {
  const paleta = paletaPorSistema(sistema);
  return corPermitida(cor, paleta);
}

/**
 * A cor de um item (já escolhida) pode ser gravada no orçamento?
 * Regra da secundária neutra: uma cor neutra sozinha NÃO compensa outra cor
 * fora da paleta. Ex.: "vermelho com clipe prata" → clipe só acompanha o
 * vermelho; como o vermelho não entra, o item inteiro não entra.
 */
export function corDoItemNaPaleta(
  colorName: string | null | undefined,
  colorHex: string | null | undefined,
  coresDoProduto: readonly CorParaFiltrar[] | null | undefined,
  sistema?: string | null,
): { colorName: string | undefined; colorHex: string | undefined; permitida: boolean } {
  const nome = (colorName ?? '').trim();
  const hex = (colorHex ?? '').trim() || undefined;
  if (!nome && !hex) return { colorName: undefined, colorHex: undefined, permitida: true };
  const paleta = paletaPorSistema(sistema);
  const direta = corPermitida({ name: nome, hex }, paleta);
  if (direta) return { colorName: nome || undefined, colorHex: hex, permitida: true };

  // "Vermelho com clipe prata": nome composto com uma cor de grupo fora da paleta
  // e uma neutra — a neutra é só o acompanhamento, o item não entra.
  const nomeNormalizado = normalizarTexto(nome);
  const temNeutra = paleta.neutras.some((n) => contemTermo(nomeNormalizado, n));
  const temProibida = ['vermelho', 'azul', 'amarelo', 'rosa', 'roxo', 'marrom', 'preto', 'branco', 'cinza']
    .some((g) => contemTermo(nomeNormalizado, g));
  if (temNeutra && temProibida) return { colorName: undefined, colorHex: undefined, permitida: false };

  // Se o cadastro do produto conhece essa cor, refaz a classificação pelo cadastro.
  const doCadastro = (coresDoProduto ?? []).find(
    (c) => normalizarTexto(c.name) === nomeNormalizado,
  );
  if (doCadastro && corPermitida(doCadastro, paleta)) {
    return { colorName: nome || undefined, colorHex: hex, permitida: true };
  }
  return { colorName: nome || undefined, colorHex: hex, permitida: false };
}

/** Remove cores fora da paleta e duplicatas (mesmo nome). Tela vazia não quebra. */
export function filtrarCoresDaPaleta<T extends CorParaFiltrar>(cores: readonly T[] | null | undefined, sistema?: string | null): T[] {
  const paleta = paletaPorSistema(sistema);
  const vistas = new Set<string>();
  const resultado: T[] = [];
  for (const cor of cores ?? []) {
    if (!cor || !corPermitida(cor, paleta)) continue;
    const chave = normalizarTexto(cor.name) || normalizarTexto(cor.hex) || '';
    if (vistas.has(chave)) continue;
    vistas.add(chave);
    resultado.push(cor);
  }
  return resultado;
}

/**
 * Valida os itens que serão gravados. Lança erro claro antes de qualquer
 * chamada ao servidor — impede burla por link, rascunho ou chamada direta.
 */
export function assertItensNaPaleta(
  itens: ReadonlyArray<{ color_name?: string | null; color_hex?: string | null }>,
  sistema?: string | null,
): void {
  const proibidos: string[] = [];
  for (const item of itens) {
    const { permitida } = corDoItemNaPaleta(item.color_name, item.color_hex, null, sistema);
    if (!permitida) proibidos.push(item.color_name || item.color_hex || '');
  }
  if (proibidos.length > 0) {
    throw new Error(
      `Cor não permitida pela paleta aprovada do sistema: ${[...new Set(proibidos)].join(', ')}. Escolha uma cor aprovada.`,
    );
  }
}
