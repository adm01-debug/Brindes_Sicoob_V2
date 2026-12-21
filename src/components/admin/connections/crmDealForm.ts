/** Formulário do negócio do CRM nativo (tabela crm_deals). */

export type CrmDealMode = "create" | "edit";

export const CRM_DEAL_STAGES = [
  { value: "novo", label: "Novo" },
  { value: "em_negociacao", label: "Em negociação" },
  { value: "proposta_enviada", label: "Proposta enviada" },
  { value: "ganho", label: "Ganho" },
  { value: "perdido", label: "Perdido" },
] as const;

export type CrmDealStage = (typeof CRM_DEAL_STAGES)[number]["value"];

export interface CrmDealFormState {
  id: string;
  title: string;
  value: string;
  currency: string;
  stage: CrmDealStage;
  closeDate: string;
  companyName: string;
  comments: string;
}

export const EMPTY_CRM_DEAL_FORM: CrmDealFormState = {
  id: "", title: "", value: "", currency: "BRL", stage: "novo", closeDate: "", companyName: "", comments: "",
};

export interface CrmDealPayload {
  title: string;
  value: number;
  currency: string;
  stage: CrmDealStage;
  close_date: string | null;
  company_name: string | null;
  comments: string | null;
}

function parseValue(raw: string): { ok: true; value: number } | { ok: false; error: string } {
  if (!raw.trim()) return { ok: true, value: 0 };
  const parsed = Number(raw.replace(/\./g, "").replace(",", "."));
  if (!Number.isFinite(parsed) || parsed < 0) {
    return { ok: false, error: "O valor deve ser um número maior ou igual a zero." };
  }
  return { ok: true, value: Math.round(parsed * 100) / 100 };
}

function parseCurrency(raw: string): { ok: true; value: string } | { ok: false; error: string } {
  const currency = raw.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) return { ok: false, error: "A moeda deve ter 3 letras (ex.: BRL)." };
  return { ok: true, value: currency };
}

function optionalText(raw: string): string | null {
  const trimmed = raw.trim();
  return trimmed ? trimmed : null;
}

/** Converte o formulário no payload de crm_deals; devolve a mensagem do primeiro campo inválido. */
export function buildCrmDealPayload(
  mode: CrmDealMode,
  form: CrmDealFormState,
): { payload?: CrmDealPayload; error?: string } {
  if (mode === "edit" && !form.id.trim()) return { error: "Negócio não identificado." };
  const title = form.title.trim();
  if (!title) return { error: "Informe o título do negócio." };
  if (title.length > 200) return { error: "O título deve ter no máximo 200 caracteres." };
  const value = parseValue(form.value);
  if (!value.ok) return { error: value.error };
  const currency = parseCurrency(form.currency);
  if (!currency.ok) return { error: currency.error };
  const stage = CRM_DEAL_STAGES.some((option) => option.value === form.stage) ? form.stage : "novo";
  return {
    payload: {
      title,
      value: value.value,
      currency: currency.value,
      stage,
      close_date: form.closeDate.trim() || null,
      company_name: optionalText(form.companyName),
      comments: optionalText(form.comments),
    },
  };
}

/** Preenche o formulário a partir de um negócio existente. */
export function dealToForm(deal: {
  id: string;
  title: string;
  value: number | string;
  currency: string;
  stage: string;
  close_date: string | null;
  company_name: string | null;
  comments: string | null;
}): CrmDealFormState {
  return {
    id: deal.id,
    title: deal.title,
    value: Number(deal.value ?? 0).toFixed(2).replace(".", ","),
    currency: deal.currency || "BRL",
    stage: (CRM_DEAL_STAGES.some((option) => option.value === deal.stage) ? deal.stage : "novo") as CrmDealStage,
    closeDate: deal.close_date ?? "",
    companyName: deal.company_name ?? "",
    comments: deal.comments ?? "",
  };
}