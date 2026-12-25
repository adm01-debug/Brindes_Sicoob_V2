/**
 * PLB-36 — exceções governadas da política de aprovação.
 *
 * A exceção não "desliga" a regra: ela vale por janela, tem limite de usos e
 * precisa de duas assinaturas (quem pede e quem decide). Este módulo concentra
 * os rótulos e as validações que a tela usa antes de chamar o servidor — as
 * mesmas regras são impostas pelas RPCs `plb36_*`.
 */

export type TipoExcecao =
  | "autoaprovacao"
  | "aprovador_sem_vinculo_ativo"
  | "pedido_acima_da_alcada"
  | "sla_de_aprovacao_vencido"
  | "revisao_depois_da_aprovacao";

export type EscopoExcecao = "cooperativa" | "pa" | "pedido";

export type StatusExcecao =
  | "pendente"
  | "aprovada"
  | "rejeitada"
  | "revogada"
  | "expirada";

export type ExcecaoPolitica = {
  id: string;
  tipo: TipoExcecao;
  escopo: EscopoExcecao;
  cooperativa_id: string | null;
  pa_id: string | null;
  order_id: string | null;
  regra_alvo: string;
  justificativa: string;
  valida_de: string;
  valida_ate: string;
  limite_usos: number | null;
  usos: number;
  status: StatusExcecao;
  solicitado_por: string;
  solicitado_em: string;
  decidido_por: string | null;
  decidido_em: string | null;
  motivo_decisao: string | null;
  revogado_por: string | null;
  revogado_em: string | null;
};

export const TIPOS_EXCECAO: { value: TipoExcecao; label: string; regra: string; descricao: string }[] = [
  {
    value: "autoaprovacao",
    label: "Autoaprovação",
    regra: "forbid_self_approval",
    descricao: "Permite que quem solicitou o pedido também o aprove, dentro da janela da exceção.",
  },
  {
    value: "aprovador_sem_vinculo_ativo",
    label: "Aprovador sem vínculo ativo",
    regra: "require_active_membership",
    descricao: "Aceita decisão de aprovador inativo ou de outra Singular durante o período autorizado.",
  },
  {
    value: "pedido_acima_da_alcada",
    label: "Pedido acima da alçada",
    regra: "approval_threshold",
    descricao: "Autoriza seguir com valor acima do teto do PA sem escalar para a Diretoria.",
  },
  {
    value: "sla_de_aprovacao_vencido",
    label: "SLA de aprovação vencido",
    regra: "approval_sla",
    descricao: "Mantém o pedido válido depois do prazo de aprovação, com registro do motivo.",
  },
  {
    value: "revisao_depois_da_aprovacao",
    label: "Revisão depois da aprovação",
    regra: "approval_policy_version",
    descricao: "Permite ajuste em pedido já aprovado sem cancelar tudo (ver PLB-39).",
  },
];

export const ESCOPOS_EXCECAO: { value: EscopoExcecao; label: string }[] = [
  { value: "cooperativa", label: "Cooperativa inteira" },
  { value: "pa", label: "Um PA" },
  { value: "pedido", label: "Um pedido" },
];

export function rotuloTipo(tipo: TipoExcecao): string {
  return TIPOS_EXCECAO.find((item) => item.value === tipo)?.label ?? tipo;
}

export function regraDoTipo(tipo: TipoExcecao): string | null {
  return TIPOS_EXCECAO.find((item) => item.value === tipo)?.regra ?? null;
}

/** Segunda assinatura: quem pediu nunca decide. */
export function podeDecidir(excecao: ExcecaoPolitica, actorId: string | null, temAutoridade: boolean): boolean {
  if (!actorId || !temAutoridade) return false;
  if (excecao.status !== "pendente") return false;
  return excecao.solicitado_por !== actorId;
}

export function podeRevogar(excecao: ExcecaoPolitica, actorId: string | null, temAutoridade: boolean): boolean {
  if (!actorId || excecao.status !== "aprovada") return false;
  return temAutoridade || excecao.solicitado_por === actorId;
}

/** Vigente agora: aprovada, dentro da janela e com usos sobrando. */
export function estaVigente(excecao: ExcecaoPolitica, agora = new Date()): boolean {
  if (excecao.status !== "aprovada") return false;
  const inicio = new Date(excecao.valida_de).getTime();
  const fim = new Date(excecao.valida_ate).getTime();
  const momento = agora.getTime();
  if (Number.isNaN(inicio) || Number.isNaN(fim)) return false;
  if (inicio > momento || fim <= momento) return false;
  return excecao.limite_usos === null || excecao.usos < excecao.limite_usos;
}

/** Mesma regra do trigger: exceção aprovada vencida não pode ser aprovada. */
export function validarSolicitacao(input: {
  tipo: TipoExcecao;
  justificativa: string;
  validaDe: string;
  validaAte: string;
  limiteUsos: string;
}): string | null {
  if (!regraDoTipo(input.tipo)) return "Tipo de exceção não previsto na política.";
  if (input.justificativa.trim().length < 30) {
    return "Justifique a exceção com ao menos 30 caracteres.";
  }
  const inicio = new Date(input.validaDe).getTime();
  const fim = new Date(input.validaAte).getTime();
  if (Number.isNaN(inicio) || Number.isNaN(fim)) return "Informe a janela de validade.";
  if (fim <= inicio) return "A validade precisa terminar depois de começar.";
  if (input.limiteUsos.trim() !== "") {
    const limite = Number(input.limiteUsos);
    if (!Number.isInteger(limite) || limite <= 0) return "O limite de usos precisa ser inteiro e positivo.";
  }
  return null;
}

export function descreverEscopo(
  excecao: ExcecaoPolitica,
  nomes: { cooperativa?: string | null; pedido?: string | null } = {},
): string {
  if (excecao.escopo === "pedido") {
    return nomes.pedido ? `Pedido ${nomes.pedido}` : `Pedido ${excecao.order_id?.slice(0, 8) ?? "—"}`;
  }
  if (excecao.escopo === "pa") return nomes.cooperativa ? `PA de ${nomes.cooperativa}` : "PA";
  return nomes.cooperativa ?? "Toda a cooperativa";
}

export function usosRestantes(excecao: ExcecaoPolitica): number | null {
  if (excecao.limite_usos === null) return null;
  return Math.max(0, excecao.limite_usos - excecao.usos);
}
