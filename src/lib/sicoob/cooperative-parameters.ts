/**
 * SIC-141 — parametros operacionais por cooperativa.
 *
 * Antes: janela de pedido, prazo de ocorrencia, minimo e SLA eram numeros
 * fixos espalhados. A segunda cooperativa nao consegue operar com politica
 * propria sem deploy. Agora sao dado versionado (`sicoob_parametros_cooperativa`)
 * e esta lib traduz a regra para a interface.
 *
 * Os defaults abaixo sao os mesmos do banco. A duplicacao e proposital e
 * testada: se alguem mudar um lado so, a tela mentiria sobre o valor real.
 */

export interface ParametrosCooperativa {
  janela_pedido_dias: number;
  prazo_ocorrencia_dias: number;
  minimo_pedido_valor: number;
  sla_atendimento_horas: number;
}

export const PARAMETROS_PADRAO: ParametrosCooperativa = {
  janela_pedido_dias: 30,
  prazo_ocorrencia_dias: 90,
  minimo_pedido_valor: 0,
  sla_atendimento_horas: 48,
};

export interface CampoParametro {
  chave: keyof ParametrosCooperativa;
  rotulo: string;
  unidade: 'dias' | 'horas' | 'moeda';
  descricao: string;
  minimo: number;
}

export const CAMPOS_PARAMETRO: readonly CampoParametro[] = [
  {
    chave: 'janela_pedido_dias',
    rotulo: 'Janela de pedido',
    unidade: 'dias',
    descricao: 'Por quantos dias a campanha aceita pedido depois de aberta.',
    minimo: 1,
  },
  {
    chave: 'prazo_ocorrencia_dias',
    rotulo: 'Prazo para abrir ocorrência',
    unidade: 'dias',
    descricao: 'Tempo apos a entrega em que o cooperado ainda pode reclamar avaria ou falta.',
    minimo: 1,
  },
  {
    chave: 'minimo_pedido_valor',
    rotulo: 'Pedido mínimo',
    unidade: 'moeda',
    descricao: 'Valor abaixo do qual o pedido não entra em produção.',
    minimo: 0,
  },
  {
    chave: 'sla_atendimento_horas',
    rotulo: 'SLA de atendimento',
    unidade: 'horas',
    descricao: 'Prazo para responder a uma ocorrência aberta.',
    minimo: 1,
  },
];

export type ErroParametro = { campo: string; mensagem: string };

const num = (v: unknown): number => {
  if (v === null || v === undefined || v === '') return Number.NaN;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : Number.NaN;
};

/** Valida o formulario inteiro; devolve so o que esta errado. */
export function validarParametros(entrada: Partial<Record<keyof ParametrosCooperativa, unknown>>): ErroParametro[] {
  const erros: ErroParametro[] = [];
  for (const campo of CAMPOS_PARAMETRO) {
    const valor = num(entrada[campo.chave]);
    if (Number.isNaN(valor)) {
      erros.push({ campo: campo.chave, mensagem: `${campo.rotulo}: informe um número.` });
      continue;
    }
    if (valor < campo.minimo) {
      erros.push({
        campo: campo.chave,
        mensagem: `${campo.rotulo}: não pode ser menor que ${campo.minimo}.`,
      });
      continue;
    }
    if (campo.unidade === 'moeda') {
      if (valor > 10_000_000) erros.push({ campo: campo.chave, mensagem: `${campo.rotulo}: valor acima do teto operacional.` });
      continue;
    }
    if (!Number.isInteger(valor)) {
      erros.push({ campo: campo.chave, mensagem: `${campo.rotulo}: use dias/horas inteiros.` });
      continue;
    }
    if (valor > 3650) erros.push({ campo: campo.chave, mensagem: `${campo.rotulo}: acima de 10 anos não faz sentido.` });
  }
  return erros;
}

/** Motivo curto nao ajuda auditoria: exige explicacao com substancia. */
export function validarMotivo(motivo: string): string | null {
  const limpo = (motivo ?? '').trim();
  if (limpo.length < 5) return 'Descreva o motivo da alteração (mínimo 5 caracteres).';
  if (limpo.length > 500) return 'Motivo muito longo (máximo 500 caracteres).';
  return null;
}

/** Compara duas versoes e devolve o que mudou, para o histórico ser legível. */
export function diferencas(
  anterior: Partial<ParametrosCooperativa>,
  novo: Partial<ParametrosCooperativa>,
): Array<{ campo: keyof ParametrosCooperativa; de: number; para: number }> {
  const out: Array<{ campo: keyof ParametrosCooperativa; de: number; para: number }> = [];
  for (const campo of CAMPOS_PARAMETRO) {
    const de = num(anterior[campo.chave]);
    const para = num(novo[campo.chave]);
    if (Number.isNaN(de) || Number.isNaN(para)) continue;
    if (de !== para) out.push({ campo: campo.chave, de, para });
  }
  return out;
}

/** Aplica os padroes por campo, para o formulario nao abrir vazio. */
export function comPadroes(
  entrada: Partial<Record<keyof ParametrosCooperativa, unknown>> | null | undefined,
): ParametrosCooperativa {
  const base = { ...PARAMETROS_PADRAO };
  if (!entrada) return base;
  for (const campo of CAMPOS_PARAMETRO) {
    const valor = num(entrada[campo.chave]);
    if (!Number.isNaN(valor)) base[campo.chave] = valor;
  }
  return base;
}

/** Verifica se um pedido atende o minimo da cooperativa. */
export function atendeMinimo(valorPedido: number, minimo: number): boolean {
  const v = num(valorPedido);
  const m = num(minimo);
  if (Number.isNaN(v)) return false;
  return v >= (Number.isNaN(m) ? 0 : m);
}
