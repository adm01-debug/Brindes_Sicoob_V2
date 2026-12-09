/**
 * Roteiro de resposta a objeção do cooperado.
 *
 * Fonte única das plays: Zapp_Web_V2, `src/data/copilot/winning-plays.ts` (CV-007/CV-042), que é
 * espelho do que o RADAR analisa nas conversas de WhatsApp. O Sicoob não reconstrói o motor: só diz
 * qual das plays da biblioteca cabe no momento deste orçamento.
 */

export type CategoriaDePlay = 'descoberta' | 'ancoragem' | 'urgencia' | 'fechamento' | 'relacionamento' | 'objection';
export type LetraBrinde = 'B' | 'R' | 'I' | 'N' | 'D' | 'E';

/** Subconjunto da play do Zapp que o orçamento precisa: id, categoria e a frase de exemplo. */
export interface Play {
  id: string;
  name: string;
  category: CategoriaDePlay;
  brindeLetter?: LetraBrinde;
  description: string;
  exampleOpener: string;
}

const LETRAS: LetraBrinde[] = ['B', 'R', 'I', 'N', 'D', 'E'];

export const PLAYS_DO_COPILOTO: Play[] = [
  { id: 'descoberta-ocasiao', name: 'Descoberta de ocasião', category: 'descoberta', brindeLetter: 'I',
    description: 'Identifica o evento/ocasião antes de falar em produto ou preço.',
    exampleOpener: 'Esses brindes são para qual ação? Assim acerto o produto.' },
  { id: 'descoberta-verba', name: 'Descoberta de verba', category: 'descoberta', brindeLetter: 'B',
    description: 'Levanta a faixa de investimento sem assustar.',
    exampleOpener: 'Vocês já têm uma faixa de investimento por peça em mente?' },
  { id: 'descoberta-prazo', name: 'Âncora de prazo', category: 'descoberta', brindeLetter: 'D',
    description: 'Crava a data antes de qualquer outro detalhe.',
    exampleOpener: 'Para quando vocês precisam deles em mãos?' },
  { id: 'descoberta-decisor', name: 'Identificar o decisor', category: 'descoberta', brindeLetter: 'R',
    description: 'Descobre quem aprova antes de mandar orçamento.',
    exampleOpener: 'Além de você, mais alguém precisa aprovar a arte ou o orçamento?' },
  { id: 'descoberta-quantidade', name: 'Âncora de quantidade', category: 'descoberta', brindeLetter: 'N',
    description: 'Levanta a quantidade e variações antes de precificar.',
    exampleOpener: 'Quantas unidades vocês estimam? Vai precisar de cores ou tamanhos diferentes?' },
  { id: 'ancoragem-valor', name: 'Ancoragem de valor', category: 'ancoragem',
    description: 'Apresenta o valor em contexto (por unidade × impacto), não como custo isolado.',
    exampleOpener: 'Com 150 peças, fica R$ X por unidade — cada colaborador leva pra casa uma lembrança do evento.' },
  { id: 'urgencia-data', name: 'Urgência pela data', category: 'urgencia', brindeLetter: 'D',
    description: 'Usa a data do evento como âncora natural de urgência.',
    exampleOpener: 'Para garantir a gravação e chegar antes do evento, o pedido precisa sair até [data].' },
  { id: 'fechamento-resumo', name: 'Fechamento por resumo', category: 'fechamento',
    description: 'Resume o que foi acordado e pede OK.',
    exampleOpener: 'Então ficou combinado: [produto], [qtd], [data de entrega], [valor]. Posso seguir com o pedido?' },
  { id: 'fechamento-proximo-passo', name: 'Fechamento pelo próximo passo', category: 'fechamento',
    description: 'Propõe o próximo micro-passo em vez do OK final.',
    exampleOpener: 'Consegue me mandar o logo em vetor até amanhã? Com ele gero um mockup no dia.' },
  { id: 'relacionamento-recorrencia', name: 'Memória de compra anterior', category: 'relacionamento',
    description: 'Menciona pedido anterior para criar continuidade.',
    exampleOpener: 'Na SIPAT do ano passado vocês levaram as garrafas — esse ano querem manter ou explorar outra opção?' },
  { id: 'objection-preco', name: 'Reframing de preço', category: 'objection',
    description: 'Transforma "caro" em análise de custo-benefício.',
    exampleOpener: 'Entendo que parece alto. Por peça é R$ X — tem gravação permanente e serve de lembrança do evento por anos.' },
  { id: 'objection-prazo', name: 'Alternativa de prazo', category: 'objection',
    description: 'Quando prazo impossível com gravação, oferece alternativa.',
    exampleOpener: 'Com esse prazo, gravação a laser não vai dar — mas consigo o mesmo com silk em [prazo menor]. Funciona?' },
];

export interface CenarioDoOrcamento {
  descontoPercentual: number;
  /** Limite de desconto que o próprio vendedor pode conceder; `null` quando não há teto. */
  limiteDeDescontoPercentual: number | null;
  /** Data de entrega pedida, em ISO (`yyyy-MM-dd`). */
  entregaEm: string | null;
  temPrecoStale: boolean;
  faltamLetrasBrinde: LetraBrinde[];
}

export interface RoteiroDeObjecao {
  titulo: string;
  play: Play;
  /** A frase do play com os valores deste orçamento no lugar dos marcadores. */
  fala: string;
}

function formatarPercentual(valor: number): string {
  return `${valor.toFixed(1).replace('.', ',')}%`;
}

function formatarData(iso: string): string {
  const [ano, mes, dia] = iso.split('-');
  if (!ano || !mes || !dia) return iso;
  return `${dia}/${mes}/${ano}`;
}

function trocar(texto: string, valores: Record<string, string>): string {
  return Object.entries(valores).reduce(
    (acc, [marcador, valor]) => acc.split(marcador).join(valor),
    texto,
  );
}

function play(id: string): Play {
  const encontrada = PLAYS_DO_COPILOTO.find((candidata) => candidata.id === id);
  if (!encontrada) throw new Error(`Play do copiloto não encontrada: ${id}`);
  return encontrada;
}

/**
 * Escolhe o roteiro pela objeção mais provável deste orçamento, na ordem de risco comercial:
 * desconto acima do teto, preço de fornecedor não confirmado, prazo apertado, depois a descoberta
 * que ainda falta (as letras B·R·I·N·D·E não cobertas pelo que o vendedor já preencheu).
 * Devolve `null` quando o orçamento não tem nada a responder — não inventa objeção.
 */
export function roteiroDeObjecao(cenario: CenarioDoOrcamento): RoteiroDeObjecao | null {
  const { descontoPercentual, limiteDeDescontoPercentual, entregaEm, temPrecoStale, faltamLetrasBrinde } = cenario;

  if (limiteDeDescontoPercentual !== null && descontoPercentual > limiteDeDescontoPercentual) {
    const excedente = descontoPercentual - limiteDeDescontoPercentual;
    const p = play('objection-preco');
    return {
      titulo: `Desconto acima do seu teto (${formatarPercentual(excedente)} a mais)`,
      play: p,
      fala: trocar(p.exampleOpener, { 'R$ X': `o desconto de ${formatarPercentual(descontoPercentual)}` }),
    };
  }

  if (temPrecoStale) {
    const p = play('ancoragem-valor');
    return {
      titulo: 'Preço do fornecedor ainda não confirmado',
      play: p,
      fala: `${trocar(p.exampleOpener, { 'R$ X': 'o valor confirmado' })} Antes de fechar, confirmo o preço com o fornecedor.`,
    };
  }

  if (entregaEm) {
    const p = play('urgencia-data');
    return {
      titulo: `Prazo: entrega em ${formatarData(entregaEm)}`,
      play: p,
      fala: trocar(p.exampleOpener, { '[data]': formatarData(entregaEm) }),
    };
  }

  const ordem: LetraBrinde[] = LETRAS.filter((letra) => faltamLetrasBrinde.includes(letra));
  const descoberta = PLAYS_DO_COPILOTO.find(
    (candidata) => candidata.category === 'descoberta'
      && candidata.brindeLetter !== undefined
      && ordem.includes(candidata.brindeLetter),
  );
  if (descoberta) {
    return { titulo: 'Dado que ainda falta no orçamento', play: descoberta, fala: descoberta.exampleOpener };
  }

  return null;
}
export interface DadosDoOrcamento {
  itens: number;
  quantidadeTotal: number;
  valorTotal: number;
  temCliente: boolean;
  temContato: boolean;
  temObservacao: boolean;
  entregaEm: string | null;
}

const LETRAS_DO_ORCAMENTO: LetraBrinde[] = ['B', 'R', 'I', 'N', 'D', 'E'];

/**
 * Letras B·R·I·N·D·E que o orçamento ainda não cobre. Só entra na lista o que dá para provar pelo
 * próprio orçamento: campo vazio é ausência comprovada, campo que a tela não tem não vira pendência.
 */
export function letrasFaltantesNoOrcamento(dados: DadosDoOrcamento): LetraBrinde[] {
  const cobertas: Record<LetraBrinde, boolean> = {
    B: dados.valorTotal > 0,
    R: dados.temContato,
    I: dados.temObservacao,
    N: dados.itens > 0 && dados.quantidadeTotal > 0,
    D: dados.entregaEm !== null,
    E: dados.temCliente,
  };
  return LETRAS_DO_ORCAMENTO.filter((letra) => !cobertas[letra]);
}