/**
 * SIC-090 — capacidade física da embalagem do kit no lado do servidor.
 *
 * O kit builder ja calcula ocupacao no navegador
 * (`src/lib/kit-builder/volume-calculator.ts`), mas o orcamento gravado pelo
 * RPC `sicoob_create_kit_quote` nao guardava essa conferencia nem a exigia.
 * Resultado: kit cotado e aprovado que nao cabe na caixa, descoberto na
 * separacao — quando nao ha mais como mudar preco.
 *
 * Esta lib define a regra que o orcamento passa a carregar junto de si:
 *  - se o dado fisico existe, a ocupacao e conferida e registrada;
 *  - se falta dimensao ou peso, o orcamento nasce marcado para revisao
 *    tecnica, em vez de fingir que esta tudo bem.
 *
 * Repetir o fator do cliente e proposital: o numero gravado no orcamento
 * precisa significar a mesma coisa que o usuario viu na tela.
 */

/** Mesmo fator de `volume-calculator.ts`. Mudar um lado exige mudar o outro. */
export const EFICIENCIA_EMPACOTAMENTO = 0.75;
/** Acima disso, o kit cabe mas sem folga: separacao fica lenta e o item pode danificar. */
export const LIMITE_ATENCAO = 85;
/** Acima de 100 a caixa nao fecha. */
export const LIMITE_MAXIMO = 100;

export interface DimensoesCaixa {
  largura_cm: number | null;
  altura_cm: number | null;
  profundidade_cm: number | null;
  /**
   * Vao interno da caixa. Quando presente tem prioridade sobre a dimensao
   * externa: e o que os itens realmente ocupam. Mesma precedencia do SQL em
   * `sicoob_conferir_caixa_do_kit`.
   */
  largura_interna_cm?: number | null;
  altura_interna_cm?: number | null;
  profundidade_interna_cm?: number | null;
  /** Peso maximo suportado pela caixa, em gramas. */
  peso_maximo_g: number | null;
}

export interface LinhaKitFisico {
  quantidade: number;
  /** Volume unitario em cm3. */
  volume_unitario_cm3: number | null;
  /** Peso unitario em gramas. */
  peso_unitario_g: number | null;
}

export type ResultadoFisico =
  | { situacao: 'completo'; ocupacao_percent: number; peso_total_g: number; excede_peso: boolean }
  | { situacao: 'revisao_tecnica'; motivo: string };

const positivo = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** Volume da caixa em cm3, ou null se alguma dimensao faltar. */
export function volumeCaixa(caixa: DimensoesCaixa): number | null {
  const interna = [caixa.largura_interna_cm, caixa.altura_interna_cm, caixa.profundidade_interna_cm].map(positivo);
  const [li, ai, pi] = interna;
  const usaInterna = li !== null && ai !== null && pi !== null;
  const l = usaInterna ? li : positivo(caixa.largura_cm);
  const a = usaInterna ? ai : positivo(caixa.altura_cm);
  const p = usaInterna ? pi : positivo(caixa.profundidade_cm);
  if (l === null || a === null || p === null) return null;
  return l * a * p;
}

/** Ocupacao em % do volume util (volume da caixa x eficiencia). */
export function ocupacao(volumeItens: number, volumeDaCaixa: number | null): number | null {
  if (volumeDaCaixa === null) return null;
  const util = volumeDaCaixa * EFICIENCIA_EMPACOTAMENTO;
  if (util <= 0) return null;
  return Math.round((volumeItens / util) * 1000) / 10;
}

/**
 * Confere o kit inteiro. Devolve `revisao_tecnica` sempre que o dado fisico
 * nao permite afirmar que cabe — nao existe "provavelmente cabe".
 */
export function conferirKit(caixa: DimensoesCaixa, linhas: LinhaKitFisico[]): ResultadoFisico {
  const volume = volumeCaixa(caixa);
  if (volume === null) {
    return { situacao: 'revisao_tecnica', motivo: 'A caixa não tem largura, altura e profundidade informadas.' };
  }
  if (linhas.length === 0) {
    return { situacao: 'revisao_tecnica', motivo: 'O kit não tem itens para conferir.' };
  }

  let volumeItens = 0;
  let pesoTotal = 0;
  const semDimensao: string[] = [];

  for (const linha of linhas) {
    const volumeUnit = positivo(linha.volume_unitario_cm3);
    const pesoUnit = positivo(linha.peso_unitario_g);
    if (volumeUnit === null) {
      semDimensao.push('item sem volume');
      continue;
    }
    volumeItens += volumeUnit * linha.quantidade;
    if (pesoUnit !== null) pesoTotal += pesoUnit * linha.quantidade;
  }

  if (semDimensao.length > 0) {
    return {
      situacao: 'revisao_tecnica',
      motivo: `${semDimensao.length} item(ns) do kit sem dimensão cadastrada — a ocupação não pode ser calculada.`,
    };
  }

  const percentual = ocupacao(volumeItens, volume);
  if (percentual === null) {
    return { situacao: 'revisao_tecnica', motivo: 'Volume da caixa inválido.' };
  }

  const pesoMax = positivo(caixa.peso_maximo_g);
  const excedePeso = pesoMax !== null && pesoTotal > pesoMax;

  return {
    situacao: 'completo',
    ocupacao_percent: percentual,
    peso_total_g: Math.round(pesoTotal),
    excede_peso: excedePeso,
  };
}

/** O kit pode seguir para produção sem intervenção humana? */
export function aprovadoAutomaticamente(resultado: ResultadoFisico): boolean {
  return resultado.situacao === 'completo' && resultado.ocupacao_percent <= LIMITE_MAXIMO && !resultado.excede_peso;
}

/** Texto curto para a tela, sem jargão. */
export function resumoFisico(resultado: ResultadoFisico): string {
  if (resultado.situacao === 'revisao_tecnica') {
    return `Revisão técnica necessária: ${resultado.motivo}`;
  }
  const partes: string[] = [`Ocupação da caixa: ${resultado.ocupacao_percent}%`];
  if (resultado.excede_peso) partes.push('peso acima do suportado pela embalagem');
  else if (resultado.ocupacao_percent > LIMITE_MAXIMO) partes.push('não cabe na caixa');
  else if (resultado.ocupacao_percent > LIMITE_ATENCAO) partes.push('cabe, mas sem folga');
  else partes.push('cabe com folga');
  return partes.join(' — ');
}
