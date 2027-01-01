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

/** Grupos de cor conhecidos. "cinza" é o grupo do Gifts que abriga prata/cromado. */
const GRUPOS = ['verde', 'laranja', 'azul', 'vermelho', 'amarelo', 'rosa', 'roxo', 'marrom', 'preto', 'branco', 'cinza'] as const;

const NUANCES_NEUTRAS = ['dourado', 'ouro', 'gold', 'prata', 'prateado', 'silver', 'natural', 'transparente', 'transparent'] as const;

const TERMOS_DE_GRUPO: ReadonlyArray<[string, readonly string[]]> = [
  ['verde', ['verde', 'green']],
  ['laranja', ['laranja', 'orange']],
  ['azul', ['azul', 'blue']],
  ['vermelho', ['vermelho', 'red']],
  ['amarelo', ['amarelo', 'yellow']],
  ['rosa', ['rosa', 'pink']],
  ['roxo', ['roxo', 'purple']],
  ['marrom', ['marrom', 'brown']],
  ['preto', ['preto', 'black']],
  ['branco', ['branco', 'white']],
  ['cinza', ['cinza', 'gray', 'grey']],
];

const GRUPO_CONHECIDO = new Set<string>([...GRUPOS, 'transparente']);

/**
 * Classifica uma cor nos 3 níveis do Gifts: grupo → variação → nuance.
 * O grupo informado manda; o nome apenas reconhece a nuance (prata, dourado...).
 */
export function classificarCor(
  cor: CorParaFiltrar,
): { grupo: string; variacao: string; nuance: string | null; reconhecida: boolean } {
  const nome = normalizarTexto(cor.name);
  const grupoInformado = normalizarTexto(cor.group || cor.groupSlug);
  const variacaoInformada = normalizarTexto(cor.variationSlug);
  const hex = (cor.hex ?? '').trim().toLowerCase();
  if (nome || grupoInformado || variacaoInformada) {
    const nuance = NUANCES_NEUTRAS.find((n) => nome === n || contemTermo(nome, n)) ?? null;
    return {
      grupo: grupoInformado ? detectarGrupo(grupoInformado) : '',
      variacao: variacaoInformada || nome,
      nuance,
      reconhecida: true,
    };
  }
  if (hex) {
    const grupo = detectarGrupoPorHex(hex);
    return { grupo, variacao: '', nuance: null, reconhecida: Boolean(grupo) };
  }
  return { grupo: '', variacao: '', nuance: null, reconhecida: false };
}

function detectarGrupo(texto: string): string {
  if (!texto) return '';
  const achado = TERMOS_DE_GRUPO.find(([, termos]) => termos.some((termo) => contemTermo(texto, termo)));
  if (achado) return achado[0];
  const inferido = detectColorGroup(texto).toLowerCase();
  // detectColorGroup devolve a 1ª palavra quando não reconhece ("misterio");
  // isso não é grupo de cor — só nome de grupo conhecido vale.
  return GRUPO_CONHECIDO.has(inferido) ? inferido : '';
}

function hexParaRgb(normalizado: string): [number, number, number] | null {
  if (!/^[\da-f]{3,8}$/.test(normalizado)) return null;
  const partes = (normalizado.length <= 4
    ? normalizado.slice(0, 3).split('').map((c) => parseInt(c + c, 16))
    : (normalizado.slice(0, 6).match(/.{2}/g) ?? []).map((c) => parseInt(c, 16))
  ).filter((n) => !Number.isNaN(n));
  if (partes.length < 3) return null;
  return [partes[0] ?? 0, partes[1] ?? 0, partes[2] ?? 0];
}

function detectarGrupoPorHex(hex: string): string {
  const rgb = hexParaRgb(hex.startsWith('#') ? hex.slice(1) : hex);
  if (!rgb) return '';
  const [r, g, b] = rgb;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max - min < 18) return 'nao_classificada';
  if (max === g) return 'verde';
  if (r - g > 40 && r - b > 40 && g > 90) return 'laranja';
  if (max === r) return 'vermelho';
  if (max === b) return 'azul';
  return 'nao_classificada';
}

function isNeutra(valor: string | null | undefined): boolean {
  if (!valor) return false;
  return NEUTRAS.includes(normalizarTexto(valor));
}

function palavras(texto: string): string[] {
  return texto.split(' ').filter(Boolean);
}

function contemNeutra(texto: string): boolean {
  return NEUTRAS.some((n) => contemTermo(texto, n));
}

function contemCorDeOutroGrupo(texto: string, principal: string): boolean {
  return GRUPOS.some((g) => g !== principal && contemTermo(texto, g));
}

/** Nome informado é próprio de uma neutra (prata, cromado, fosco, acetinado, dourado...)? */
const NOMES_NEUTROS = new Set<string>([...NEUTRAS, ...NUANCES_NEUTRAS, 'cromado', 'fosco', 'acetinado']);

function nomeEhNeutra(texto: string): boolean {
  const [primeira] = palavras(texto);
  return Boolean(primeira && NOMES_NEUTROS.has(primeira));
}

/**
 * O cadastro diz grupo de fora da paleta (Cinza em abriga prata/cromado; Amarelo
 * abriga dourado). Só é neutra se o nome da própria cor for de neutra.
 */
function grupoForaEhNeutra(classificada: ReturnType<typeof classificarCor>, nome: string): boolean {
  const grupo = classificada.grupo;
  if (isNeutra(grupo)) return true;
  if (grupo !== 'cinza' && grupo !== 'amarelo') return false;
  if (nomeEhNeutra(nome)) return true;
  return grupo === 'amarelo' && isNeutra(classificada.nuance);
}

/** Grupo igual à cor principal: nome composto só passa se o acompanhamento é neutro. */
function passaPelaCorPrincipal(nome: string, paleta: PaletaDaCooperativa): boolean {
  const outra = GRUPOS.find((g) => g !== paleta.principal && contemTermo(nome, g));
  if (!outra) return true;
  if (!contemNeutra(nome)) return false;
  return nomeEhNeutra(nome) || palavras(nome).every((p) => p !== outra);
}

/**
 * Sem grupo conhecido: o nome decide.
 * - o nome traz a cor principal (ex.: "Verde" sem cadastro) → mesma regra da cor principal;
 * - nome neutro (prata, dourado...) → passa;
 * - nome de outro grupo → não passa;
 * - nome sem classificação → nunca é aprovado em silêncio.
 */
function passaPeloNome(nome: string, nuance: string | null, paleta: PaletaDaCooperativa): boolean {
  if (contemTermo(nome, paleta.principal)) return passaPelaCorPrincipal(nome, paleta);
  if (!contemNeutra(nome) && !isNeutra(nuance)) return false;
  if (!contemCorDeOutroGrupo(nome, paleta.principal)) return true;
  if (!contemTermo(nome, paleta.principal)) return false;
  return palavras(nome).every(
    (p) => !(GRUPOS as readonly string[]).includes(p) || p === paleta.principal,
  );
}

/**
 * O filtro por nome só distingue um grupo quando a palavra do grupo está no nome
 * (ou no cadastro). Cores sem grupo ("Verde" sem cadastro do Gifts) são classificadas
 * pelo próprio nome; a gravação no orçamento só exige que o nome não seja de outro grupo.
 */
export function corPermitida(cor: CorParaFiltrar, paleta: PaletaDaCooperativa): boolean {
  const classificada = classificarCor(cor);
  if (!classificada.reconhecida) return false;
  const nome = normalizarTexto(cor.name);
  const { grupo } = classificada;
  if (!grupo) return passaPeloNome(nome, classificada.nuance, paleta);
  if (grupo === paleta.principal) return passaPelaCorPrincipal(nome, paleta);
  return grupoForaEhNeutra(classificada, nome);
}

/** A cor do produto é aprovada pela paleta? Cor sem classificação nunca é aprovada em silêncio. */
export function corDentroDaPaleta(cor: CorParaFiltrar, sistema?: string | null): boolean {
  return corPermitida(cor, paletaPorSistema(sistema));
}

/**
 * A cor de um item (já escolhida) pode ser gravada no orçamento?
 * Regra da secundária neutra: uma cor neutra sozinha NÃO compensa outra cor
 * fora da paleta. Ex.: "vermelho com clipe prata" → o clipe só acompanha o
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
  const permitida = corDeItemPermitida(nome, hex, coresDoProduto, paletaPorSistema(sistema));
  return permitida
    ? { colorName: nome || undefined, colorHex: hex, permitida: true }
    : { colorName: undefined, colorHex: undefined, permitida: false };
}

function corDeItemPermitida(
  nome: string,
  hex: string | undefined,
  coresDoProduto: readonly CorParaFiltrar[] | null | undefined,
  paleta: PaletaDaCooperativa,
): boolean {
  const nomeNormalizado = normalizarTexto(nome);
  if (!nomeNormalizado && !hex) return true;
  const compostaProibida = contemNeutra(nomeNormalizado)
    && contemCorDeOutroGrupo(nomeNormalizado, paleta.principal)
    && !contemTermo(nomeNormalizado, paleta.principal);
  if (compostaProibida) return false;
  if (corPermitida({ name: nome, hex }, paleta)) return true;
  // Se o cadastro do produto conhece essa cor, refaz a classificação pelo cadastro.
  const doCadastro = (coresDoProduto ?? []).find(
    (c) => normalizarTexto(c.name) === nomeNormalizado,
  );
  return Boolean(doCadastro && corPermitida(doCadastro, paleta));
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
